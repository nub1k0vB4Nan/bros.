const firebaseConfig = {
    apiKey: "AIzaSyAU6m9G1xQzCjrr4-36q8yLHBiYw6seItc",
    authDomain: "bros-chat107.firebaseapp.com",
    projectId: "bros-chat107",
    storageBucket: "bros-chat107.firebasestorage.app",
    messagingSenderId: "328935806853",
    appId: "1:328935806853:web:4b5b566166144c8d8796ec"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

let currentFolder = 'all';
let chatsData = [];
let selectedChatId = null;

function moveIndicator(element) {
    const indicator = document.getElementById('folder-indicator');
    if (!indicator || !element) return;

    const targetWidth = element.offsetWidth;
    const targetLeft = element.offsetLeft;

    indicator.style.width = `${targetWidth}px`;
    indicator.style.transform = `translateX(${targetLeft}px)`;
}

async function sendMessage() {
    const input = document.querySelector('.chat-input');
    if (!input || !input.value.trim() || !selectedChatId) return;

    const messageText = input.value.trim();
    input.value = '';

    const formattedLastMessage = `Вы: ${messageText}`;

    try {
        await db.collection('messages').add({
            chat_id: selectedChatId,
            text: messageText,
            sender: 'me',
            created_at: firebase.firestore.FieldValue.serverTimestamp()
        });

        await db.collection('chats').doc(selectedChatId).update({
            last_message: formattedLastMessage
        });

        loadMessages(selectedChatId);
        loadChats();
        
    } catch (err) {
        console.error('Ошибка отправки Firebase:', err.message);
    }
}

function loadMessages(chatId) {
    const historyContainer = document.querySelector('.chat-view-history');
    if (!historyContainer) return;

    db.collection('messages')
        .where('chat_id', '==', chatId)
        .orderBy('created_at', 'asc')
        .get()
        .then((snapshot) => {
            historyContainer.innerHTML = '';
            
            if (!snapshot.empty) {
                snapshot.forEach((doc) => {
                    const msg = doc.data();
                    const isMe = msg.sender === 'me' ? 'me' : 'other';
                    const msgHtml = `
                        <div class="message-bubble ${isMe}">
                            <div class="message-text">${msg.text}</div>
                        </div>
                    `;
                    historyContainer.insertAdjacentHTML('beforeend', msgHtml);
                });
                historyContainer.scrollTop = historyContainer.scrollHeight;
            } else {
                historyContainer.innerHTML = '<div style="text-align:center; color:#4b5563; font-size:14px; margin-top:20px;">Нет сообщений. Напишите что-нибудь первым!</div>';
            }
        })
        .catch((err) => {
            console.error('Ошибка загрузки сообщений:', err.message);
            historyContainer.innerHTML = `<div style="text-align:center; color:#ef4444; font-size:14px; margin-top:20px;">Ошибка сети: база данных недоступна</div>`;
        });
}

function openChatView(chat) {
    const rightPanel = document.getElementById('right-panel');
    selectedChatId = chat.id;

    document.querySelectorAll('.chat-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    const selectedItem = document.querySelector(`[data-chat-id="${chat.id}"]`);
    if (selectedItem) {
        selectedItem.classList.add('selected');
    }

    const chatHtml = `
        <div class="chat-view">
            <header class="chat-view-header">
                <div class="chat-view-user-info">
                    <div class="chat-view-avatar">${chat.avatar || '??'}</div>
                    <span class="chat-view-name">${chat.name}</span>
                </div>
                <button class="chat-view-menu-btn">
                    <span></span>
                    <span></span>
                    <span></span>
                </button>
            </header>

            <div class="chat-view-history">
                <div style="text-align:center; color:#4b5563; font-size:14px; margin-top:20px;">Загрузка истории...</div>
            </div>

            <div class="chat-view-input-bar">
                <div class="chat-input-wrapper">
                    <button class="input-icon-btn emoji-btn">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <path d="M8 14s1.5 2 4 2 4-2 4-2"></path>
                            <line x1="9" y1="9" x2="9.01" y2="9"></line>
                            <line x1="15" y1="9" x2="15.01" y2="9"></line>
                        </svg>
                    </button>
                    
                    <input type="text" class="chat-input" placeholder="Напишите сообщение...">
                    
                    <button class="input-icon-btn attach-btn">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
                        </svg>
                    </button>
                </div>
                
                <button class="send-btn" onclick="sendMessage()">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="22" y1="2" x2="11" y2="13"></line>
                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                    </svg>
                </button>
            </div>
        </div>
    `;

    rightPanel.innerHTML = chatHtml;

    const inputElement = rightPanel.querySelector('.chat-input');
    if (inputElement) {
        inputElement.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') sendMessage();
        });
    }

    loadMessages(chat.id);
}

function renderChats() {
    const container = document.getElementById('chats-container');
    container.innerHTML = '';

    let filtered = chatsData;
    if (currentFolder !== 'all') {
        filtered = chatsData.filter(chat => chat.type === currentFolder);
    }

    if (filtered.length === 0) {
        container.innerHTML = '<div class="empty-state">Нет активных чатов в этой категории</div>';
        return;
    }

    let renderedCount = 0;

    filtered.forEach((chat) => {
        if (currentFolder === 'all' && renderedCount > 0 && renderedCount % 5 === 0) {
            const partnerHtml = `
                <div class="chat-item special-partner-item">
                    <div class="chat-avatar" style="color: #f59e0b; border-color: rgba(245, 158, 11, 0.3);">⚡</div>
                    <div class="chat-info">
                        <div class="chat-top-row">
                            <span class="chat-name" style="color: #f59e0b;">Информационный партнер</span>
                            <span class="partner-badge">Инфо</span>
                        </div>
                        <div class="chat-bottom-row">
                            <span class="chat-message">Официальный блок обновлений</span>
                        </div>
                    </div>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', partnerHtml);
        }

        const badgeHtml = chat.badge > 0 ? `<span class="chat-badge">${chat.badge}</span>` : '';
        const isSelected = chat.id === selectedChatId ? 'selected' : '';
        
        const chatHtml = `
            <div class="chat-item ${isSelected}" data-chat-id="${chat.id}">
                <div class="chat-avatar">${chat.avatar || '??'}</div>
                <div class="chat-info">
                    <div class="chat-top-row">
                        <span class="chat-name">${chat.name}</span>
                        <span class="chat-time">${chat.time || ''}</span>
                    </div>
                    <div class="chat-bottom-row">
                        <span class="chat-message">${chat.last_message || 'Нет сообщений'}</span>
                        ${badgeHtml}
                    </div>
                </div>
            </div>
        `;
        
        container.insertAdjacentHTML('beforeend', chatHtml);
        
        const currentElement = container.lastElementChild;
        if (!currentElement.classList.contains('special-partner-item')) {
            currentElement.addEventListener('click', () => openChatView(chat));
        }

        renderedCount++;
    });
}

function loadChats() {
    db.collection('chats').get().then((snapshot) => {
        chatsData = [];
        snapshot.forEach((doc) => {
            chatsData.push({ id: doc.id, ...doc.data() });
        });
        renderChats();
    }).catch((err) => {
        console.error('Ошибка загрузки чатов Firebase:', err.message);
        renderChats();
    });
}

function switchFolder(typeOfFolder, element) {
    document.querySelectorAll('.folder-btn').forEach(btn => btn.classList.remove('active'));
    element.classList.add('active');
    
    currentFolder = typeOfFolder;
    moveIndicator(element);
    renderChats();
}

document.addEventListener('DOMContentLoaded', () => {
    const activeBtn = document.querySelector('.folder-btn.active');
    if (activeBtn) {
        setTimeout(() => {
            moveIndicator(activeBtn);
        }, 50);
    }
    loadChats();
});