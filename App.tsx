
import React, { useState, useEffect, useCallback } from 'react';
import ChatSidebar from './components/ChatSidebar';
import ChatWindow from './components/ChatWindow';
import SettingsModal from './components/SettingsModal';
import NewChatModal from './components/NewChatModal';
import WebhookTesterModal from './components/WebhookTesterModal';
import { generateReply } from './services/geminiService';
import { sendWhatsAppMessage, parseWebhookMessage, WhatsAppWebhookPayload, uploadMedia } from './services/whatsappService';
import { Chat, Message, MessageType, MessageStatus, ChatStatus, AppSettings, ClientProfile, User } from './types';

// Mock Data Generators
const NAMES = ["Ana Silva", "Carlos Souza", "Beatriz Oliveira", "João Ferreira", "Fernanda Lima", "Pedro Santos"];

const MOCK_USERS: User[] = [
  { id: 'attendant1', name: 'Atendente 1', avatar: 'https://i.pravatar.cc/150?u=attendant1' },
  { id: 'attendant2', name: 'Atendente 2', avatar: 'https://i.pravatar.cc/150?u=attendant2' },
];

const INITIAL_CHATS: Chat[] = [
  {
    id: '1',
    contact: {
      id: 'c1',
      name: 'Mariana Costa',
      avatar: 'https://i.pravatar.cc/150?u=mariana',
      phoneNumber: '5511999999999',
      isOnline: true,
      lastSeen: 'visto por último hoje às 14:30'
    },
    messages: [
      {
        id: 'm1',
        chatId: '1',
        senderId: 'c1',
        content: 'Olá, gostaria de saber mais sobre os planos.',
        type: MessageType.TEXT,
        timestamp: Date.now() - 1000 * 60 * 60,
        status: MessageStatus.READ
      }
    ],
    unreadCount: 1,
    lastMessageTimestamp: Date.now() - 1000 * 60 * 60,
    status: ChatStatus.ACTIVE,
    attendantId: MOCK_USERS[0].id // Atribuir ao primeiro atendente por padrão para teste
  },
  {
    id: '2',
    contact: {
      id: 'c2',
      name: 'Ricardo Alves',
      avatar: 'https://i.pravatar.cc/150?u=ricardo',
      phoneNumber: '5511988888888',
      isOnline: false,
      lastSeen: 'visto por último ontem'
    },
    messages: [
      {
        id: 'm2',
        chatId: '2',
        senderId: 'c2',
        content: 'Tenho uma dúvida sobre a fatura.',
        type: MessageType.TEXT,
        timestamp: Date.now() - 1000 * 60 * 30,
        status: MessageStatus.READ
      }
    ],
    unreadCount: 1,
    lastMessageTimestamp: Date.now() - 1000 * 60 * 30,
    status: ChatStatus.QUEUE,
    attendantId: null // Na fila, sem atendente
  }
];

const SETTINGS_KEY = 'zapconnect_settings';
const CHATS_KEY = 'zapconnect_chats';
const CURRENT_USER_KEY = 'zapconnect_current_user';

const App: React.FC = () => {
  const [users, setUsers] = useState<User[]>(MOCK_USERS);
  const [currentUser, setCurrentUser] = useState<User>(() => {
    try {
      const savedUser = localStorage.getItem(CURRENT_USER_KEY);
      return savedUser ? JSON.parse(savedUser) : MOCK_USERS[0];
    } catch (error) {
      console.error("Erro ao carregar usuário atual:", error);
      return MOCK_USERS[0];
    }
  });

  // Load Chats from LocalStorage or fallback to INITIAL_CHATS
  const [chats, setChats] = useState<Chat[]>(() => {
    try {
      const savedChats = localStorage.getItem(CHATS_KEY);
      return savedChats ? JSON.parse(savedChats) : INITIAL_CHATS;
    } catch (error) {
      console.error("Erro ao carregar chats:", error);
      return INITIAL_CHATS;
    }
  });

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  
  // Modals state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [isWebhookTesterOpen, setIsWebhookTesterOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    // Load settings from localStorage on initial render
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? JSON.parse(saved) : {
      whatsappToken: '',
      phoneNumberId: '',
      businessAccountId: ''
    };
  });

  // Save Chats to LocalStorage whenever they change
  useEffect(() => {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
  }, [chats]);

  // Save currentUser to LocalStorage whenever it changes
  useEffect(() => {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(currentUser));
  }, [currentUser]);

  const handleSaveSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
  };

  // Helper to convert file to base64 for Gemini
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleSendMessage = async (content: string, type: MessageType, file?: File) => {
    if (!activeChatId) return;

    let attachmentUrl = '';
    let base64Data = '';

    if (file) {
      attachmentUrl = URL.createObjectURL(file);
      try {
        base64Data = await fileToBase64(file);
      } catch (e) {
        console.error("Error converting file", e);
      }
    }

    const currentChat = chats.find(c => c.id === activeChatId);
    
    // Create optimistic message with PENDING status
    const newMessage: Message = {
      id: Date.now().toString(),
      chatId: activeChatId,
      senderId: 'me',
      content,
      type,
      timestamp: Date.now(),
      status: MessageStatus.PENDING, // Start as pending
      attachment: file ? {
        id: Date.now().toString(),
        type,
        url: attachmentUrl,
        name: file.name,
        size: file.size,
        mimeType: file.type,
        data: base64Data
      } : undefined
    };

    // Add message to state immediately
    setChats(prevChats => prevChats.map(chat => {
      if (chat.id === activeChatId) {
        return {
          ...chat,
          messages: [...chat.messages, newMessage],
          lastMessageTimestamp: newMessage.timestamp,
        };
      }
      return chat;
    }));

    // Attempt to send to Real WhatsApp API
    if (currentChat && settings.whatsappToken && currentChat.attendantId === currentUser.id) { // Only send if assigned to current user and token exists
       const cleanPhone = currentChat.contact.phoneNumber.replace(/\D/g, '');
       
       // Handle Media Upload First
       let mediaId: string | undefined = undefined;
       if (file) {
         const uploadedId = await uploadMedia(settings, file);
         if (uploadedId) {
           mediaId = uploadedId;
         } else {
           // Mark as failed if upload fails
           setChats(prevChats => prevChats.map(chat => {
             if (chat.id === activeChatId) {
                return {
                  ...chat,
                  messages: chat.messages.map(m => 
                    m.id === newMessage.id ? { ...m, status: MessageStatus.FAILED } : m
                  )
                };
             }
             return chat;
           }));
           return;
         }
       }

       // Send Message
       sendWhatsAppMessage(settings, cleanPhone, content, type, mediaId)
         .then((success) => {
             setChats(prevChats => prevChats.map(chat => {
               if (chat.id === activeChatId) {
                 return {
                   ...chat,
                   messages: chat.messages.map(m => 
                     m.id === newMessage.id 
                       ? { ...m, status: success ? MessageStatus.SENT : MessageStatus.FAILED } 
                       : m
                   )
                 };
               }
               return chat;
             }));

             if (!success) {
               console.error("Failed to send WhatsApp message via API");
             }
         }).catch(error => {
            console.error("Error sending message via WhatsApp API:", error);
            setChats(prevChats => prevChats.map(chat => {
             if (chat.id === activeChatId) {
                return {
                  ...chat,
                  messages: chat.messages.map(m => 
                    m.id === newMessage.id ? { ...m, status: MessageStatus.FAILED } : m
                  )
                };
             }
             return chat;
           }));
         });
    } else {
        // If simulated or no token, mark as sent after short delay
        setTimeout(() => {
           setChats(prevChats => prevChats.map(chat => {
             if (chat.id === activeChatId) {
               return {
                 ...chat,
                 messages: chat.messages.map(m => 
                   m.id === newMessage.id ? { ...m, status: MessageStatus.SENT } : m
                 ),
                 typing: true // Trigger AI typing for simulation
               };
             }
             return chat;
           }));

           // Trigger AI Reply only for simulated chats (not for real_ contacts)
           if (currentChat && !currentChat.contact.id.startsWith('real_')) {
             setTimeout(async () => {
               const replyText = await generateReply(
                 currentChat.contact.name,
                 currentChat.messages,
                 content || (type === MessageType.AUDIO ? "[Áudio enviado]" : "[Arquivo enviado]"),
                 type === MessageType.IMAGE ? base64Data : undefined
               );

               const replyMessage: Message = {
                 id: (Date.now() + 1).toString(),
                 chatId: activeChatId,
                 senderId: currentChat.contact.id,
                 content: replyText,
                 type: MessageType.TEXT,
                 timestamp: Date.now(),
                 status: MessageStatus.READ
               };

               setChats(prev => prev.map(c => {
                 if (c.id === activeChatId) {
                   return {
                     ...c,
                     messages: [...c.messages, replyMessage],
                     lastMessageTimestamp: replyMessage.timestamp,
                     typing: false,
                     unreadCount: c.id === activeChatId ? 0 : c.unreadCount + 1
                   };
                 }
                 return c;
               }));
             }, 2000);
           }
        }, 600);
    }
  };

  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setIsSidebarOpen(false); // Close sidebar on mobile
    
    // Mark as read
    setChats(prev => prev.map(c => 
      c.id === chatId ? { ...c, unreadCount: 0 } : c
    ));
  };

  const handleAcceptChat = (chatId: string) => {
    setChats(prev => prev.map(c => 
      c.id === chatId ? { ...c, status: ChatStatus.ACTIVE, unreadCount: 0, attendantId: currentUser.id } : c
    ));
    setActiveChatId(chatId); // Auto select upon accepting
    setIsSidebarOpen(false); // Close sidebar on mobile
  };

  const handleResolveChat = (chatId: string) => {
    setChats(prev => prev.map(c => 
      c.id === chatId ? { ...c, status: ChatStatus.RESOLVED } : c
    ));
    setActiveChatId(null); // Deselect
    setIsSidebarOpen(true); // Re-open sidebar to show chat list
  };

  const handleCreateChatFromModal = (name: string, phone: string) => {
    const newChat: Chat = {
      id: Date.now().toString(),
      contact: {
        id: `real_${phone}`, // Prefix to identify manual/real chats
        name: name,
        phoneNumber: phone,
        avatar: '',
        isOnline: true,
        lastSeen: 'online'
      },
      messages: [],
      unreadCount: 0,
      lastMessageTimestamp: Date.now(),
      status: ChatStatus.ACTIVE,
      attendantId: currentUser.id // New chats created manually are active and assigned to current user
    };

    setChats(prev => [newChat, ...prev]);
    setActiveChatId(newChat.id);
    setIsSidebarOpen(false); // Close sidebar on mobile
  };

  const handleSimulateIncoming = () => {
    const randomName = NAMES[Math.floor(Math.random() * NAMES.length)];
    const randomId = Date.now().toString();
    const newChat: Chat = {
      id: randomId,
      contact: {
        id: `user_${randomId}`,
        name: randomName,
        avatar: `https://i.pravatar.cc/150?u=${randomId}`,
        phoneNumber: `55119${Math.floor(Math.random() * 90000000 + 10000000)}`,
        isOnline: true
      },
      messages: [{
        id: `msg_${randomId}`,
        chatId: randomId,
        senderId: `user_${randomId}`,
        content: "Olá, gostaria de falar com um atendente.",
        type: MessageType.TEXT,
        timestamp: Date.now(),
        status: MessageStatus.DELIVERED
      }],
      unreadCount: 1,
      lastMessageTimestamp: Date.now(),
      status: ChatStatus.QUEUE, // Chats from simulation go to queue
      attendantId: null // No attendant initially
    };

    setChats(prev => [newChat, ...prev]);
  };

  const handleIncomingWebhook = useCallback((payload: WhatsAppWebhookPayload) => {
      const event = parseWebhookMessage(payload);
      
      if (!event) return;

      setChats(currentChats => {
        // Handle STATUS update
        if (event.type === 'status') {
           return currentChats.map(chat => ({
             ...chat,
             messages: chat.messages.map(msg => 
               msg.id === event.id || (msg.id.includes(event.id)) ? { ...msg, status: event.status } : msg
             )
           }));
        }

        // Handle INCOMING MESSAGE
        if (event.type === 'message') {
           const existingChat = currentChats.find(c => c.contact.phoneNumber === event.contact.phoneNumber);
           
           if (existingChat) {
             // Append to existing chat
             // If chat was resolved, re-open it to QUEUE
             const newStatus = existingChat.status === ChatStatus.RESOLVED ? ChatStatus.QUEUE : existingChat.status;
             
             return currentChats.map(chat => {
               if (chat.id === existingChat.id) {
                 return {
                   ...chat,
                   messages: [...chat.messages, {
                     id: event.message.id,
                     chatId: chat.id,
                     senderId: chat.contact.id,
                     content: event.message.content,
                     type: event.message.msgType,
                     timestamp: event.message.timestamp,
                     status: MessageStatus.DELIVERED // Status for incoming message
                   }],
                   lastMessageTimestamp: event.message.timestamp,
                   unreadCount: chat.id === activeChatId ? 0 : chat.unreadCount + 1,
                   status: newStatus,
                   attendantId: newStatus === ChatStatus.QUEUE ? null : existingChat.attendantId // If re-opened to queue, remove attendant
                 };
               }
               return chat;
             });
           } else {
             // Create NEW chat in QUEUE
             const newChatId = Date.now().toString();
             const newChat: Chat = {
               id: newChatId,
               contact: {
                 id: event.contact.id, // WhatsApp ID
                 name: event.contact.name,
                 phoneNumber: event.contact.phoneNumber,
                 avatar: '', // TODO: Fetch contact profile image from WhatsApp API if available
                 isOnline: true
               },
               messages: [{
                 id: event.message.id,
                 chatId: newChatId,
                 senderId: event.contact.id,
                 content: event.message.content,
                 type: event.message.msgType,
                 timestamp: event.message.timestamp,
                 status: MessageStatus.DELIVERED
               }],
               unreadCount: 1,
               lastMessageTimestamp: event.message.timestamp,
               status: ChatStatus.QUEUE,
               attendantId: null // New incoming chats are always in queue without an attendant
             };
             return [newChat, ...currentChats];
           }
        }
        return currentChats;
      });
  }, [activeChatId]);

  const handleWebhookTesterInject = (json: string) => {
    try {
      const payload = JSON.parse(json);
      handleIncomingWebhook(payload);
    } catch (e) {
      console.error("Failed to parse webhook JSON", e);
    }
  };

  const handleUpdateContactProfile = (contactId: string, profile: ClientProfile) => {
    setChats(prev => prev.map(chat => {
       if (chat.contact.id === contactId) {
          return {
             ...chat,
             contact: {
                ...chat.contact,
                profile: profile
             }
          };
       }
       return chat;
    }));
  };

  const handleSwitchUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (user) {
      setCurrentUser(user);
      setActiveChatId(null); // Deselect current chat when switching user
      setIsSidebarOpen(true); // Ensure sidebar is open to see new user's chats
    }
  };


  // Add event listener for external scripts/console testing of webhook
  useEffect(() => {
    const handleWindowMessage = (event: MessageEvent) => {
      if (event.data?.type === 'WHATSAPP_WEBHOOK') {
        handleIncomingWebhook(event.data.payload);
      }
    };
    window.addEventListener('message', handleWindowMessage);
    return () => window.removeEventListener('message', handleWindowMessage);
  }, [handleIncomingWebhook]);

  const activeChat = chats.find(c => c.id === activeChatId);

  return (
    <div className="flex h-screen overflow-hidden bg-[#d1d7db]">
      {/* Sidebar - Toggled on mobile */}
      <ChatSidebar 
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onAcceptChat={handleAcceptChat}
        onSimulateIncoming={handleSimulateIncoming}
        onCreateNewChat={() => setIsNewChatModalOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenWebhookTester={() => setIsWebhookTesterOpen(true)}
        isOpen={isSidebarOpen}
        currentUser={currentUser} // Pass currentUser
        users={users} // Pass users list
        onSwitchUser={handleSwitchUser} // Pass switch user handler
      />

      {/* Chat Window - Full screen on mobile if active */}
      <main className={`flex-1 min-w-0 h-full relative ${!isSidebarOpen || activeChatId ? 'block' : 'hidden md:block'}`}>
        <ChatWindow 
          chat={activeChat}
          onSendMessage={handleSendMessage}
          onBack={() => {
             setActiveChatId(null);
             setIsSidebarOpen(true);
          }}
          onResolveChat={handleResolveChat}
          onAcceptChat={handleAcceptChat}
          onUpdateContactProfile={handleUpdateContactProfile}
        />
      </main>

      {/* Modals */}
      <SettingsModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />

      <NewChatModal 
        isOpen={isNewChatModalOpen}
        onClose={() => setIsNewChatModalOpen(false)}
        onCreate={handleCreateChatFromModal}
      />

      <WebhookTesterModal 
        isOpen={isWebhookTesterOpen}
        onClose={() => setIsWebhookTesterOpen(false)}
        onInject={handleWebhookTesterInject}
      />
    </div>
  );
};

export default App;