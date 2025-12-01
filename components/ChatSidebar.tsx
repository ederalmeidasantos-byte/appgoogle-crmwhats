
import React, { useState } from 'react';
import { Chat, ChatStatus, User } from '../types';
import { Search, Check, UserPlus, Users, MessageSquare, Settings, ArrowDownToLine, MessageCirclePlus, Code, ChevronDown } from 'lucide-react';

interface ChatSidebarProps {
  chats: Chat[];
  activeChatId: string | null;
  currentUser: User;
  users: User[];
  onSwitchUser: (userId: string) => void;
  onSelectChat: (chatId: string) => void;
  onAcceptChat: (chatId: string) => void;
  onSimulateIncoming: () => void;
  onCreateNewChat: () => void;
  onOpenSettings: () => void;
  onOpenWebhookTester: () => void;
  isOpen: boolean;
}

const ChatSidebar: React.FC<ChatSidebarProps> = ({ 
  chats, 
  activeChatId, 
  currentUser,
  users,
  onSwitchUser,
  onSelectChat, 
  onAcceptChat,
  onSimulateIncoming,
  onCreateNewChat,
  onOpenSettings,
  onOpenWebhookTester,
  isOpen 
}) => {
  const [activeTab, setActiveTab] = useState<ChatStatus>(ChatStatus.ACTIVE);
  const [searchTerm, setSearchTerm] = useState('');

  const formatTime = (timestamp: number) => {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  // Filter Logic:
  // QUEUE: Status is QUEUE AND has NO attendant (attendantId is null/undefined)
  const queueChats = chats.filter(c => c.status === ChatStatus.QUEUE && !c.attendantId);
  const queueCount = queueChats.length;

  // ACTIVE: Status is ACTIVE AND attendantId matches current User
  const myActiveChats = chats.filter(c => c.status === ChatStatus.ACTIVE && c.attendantId === currentUser.id);
  const activeCount = myActiveChats.length;

  // Find the next person in line (Oldest timestamp in queue)
  const nextQueueChat = queueChats.sort((a, b) => a.lastMessageTimestamp - b.lastMessageTimestamp)[0];

  // List to display based on tab
  const chatsToDisplay = activeTab === ChatStatus.QUEUE ? queueChats : myActiveChats;

  const filteredChats = chatsToDisplay
    .filter(chat => {
      const matchesSearch = 
        chat.contact.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        chat.contact.phoneNumber.includes(searchTerm);
      return matchesSearch;
    })
    .sort((a, b) => {
      if (activeTab === ChatStatus.QUEUE) {
        // QUEUE: FIFO (Oldest first)
        return a.lastMessageTimestamp - b.lastMessageTimestamp;
      } else {
        // ACTIVE: LIFO (Newest first)
        return b.lastMessageTimestamp - a.lastMessageTimestamp;
      }
    });

  return (
    <div className={`${isOpen ? 'flex' : 'hidden'} md:flex flex-col w-full h-full bg-[#1f2937] border-r border-gray-700 z-10 text-gray-100 font-sans`}>
      {/* Header with User Selector */}
      <div className="flex flex-col px-4 py-3 bg-[#1f2937] border-b border-gray-700 shrink-0 gap-3">
        <div className="flex items-center justify-between">
           <h1 className="text-lg font-bold text-sky-500 tracking-wide">WhatsApp CRM</h1>
           <div className="flex gap-2 text-gray-400">
             <button onClick={onOpenWebhookTester} title="Testar Webhook" className="hover:bg-slate-700 p-1.5 rounded-full transition-colors">
                <Code className="w-4 h-4" />
             </button>
             <button onClick={onOpenSettings} title="Configurações" className="hover:bg-slate-700 p-1.5 rounded-full transition-colors">
                <Settings className="w-4 h-4" />
             </button>
           </div>
        </div>

        {/* User Switcher (Simulation) */}
        <div className="relative">
           <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
           </div>
           <select 
             value={currentUser.id}
             onChange={(e) => onSwitchUser(e.target.value)}
             className="w-full bg-slate-800 text-sm text-gray-200 pl-6 pr-8 py-1.5 rounded-lg border border-slate-600 outline-none focus:border-sky-500 appearance-none cursor-pointer"
           >
             {users.map(u => (
               <option key={u.id} value={u.id}>{u.name}</option>
             ))}
           </select>
           <ChevronDown className="absolute right-2 top-2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-[#1f2937] border-b border-gray-700 shrink-0">
        <button 
          onClick={() => setActiveTab(ChatStatus.ACTIVE)}
          className={`flex-1 py-3 text-sm font-medium flex justify-center items-center gap-2 border-b-2 transition-all ${
            activeTab === ChatStatus.ACTIVE 
              ? 'border-sky-500 text-sky-500 bg-slate-800/50' 
              : 'border-transparent text-gray-400 hover:bg-slate-800 hover:text-gray-200'
          }`}
        >
          <div className="relative">
            <MessageSquare className="w-4 h-4" />
            {activeCount > 0 && (
              <span className="absolute -top-2 -right-3 bg-sky-600 text-white text-[10px] font-bold px-1.5 h-4 rounded-full flex items-center justify-center min-w-[16px]">
                {activeCount}
              </span>
            )}
          </div>
          <span className="ml-1">Atendimentos</span>
        </button>
        <button 
          onClick={() => setActiveTab(ChatStatus.QUEUE)}
          className={`flex-1 py-3 text-sm font-medium flex justify-center items-center gap-2 border-b-2 transition-all ${
            activeTab === ChatStatus.QUEUE 
              ? 'border-red-500 text-red-400 bg-slate-800/50' 
              : 'border-transparent text-gray-400 hover:bg-slate-800 hover:text-gray-200'
          }`}
        >
          <div className="relative">
            <Users className="w-4 h-4" />
            {queueCount > 0 && (
              <span className="absolute -top-2 -right-3 bg-red-500 text-white text-[10px] font-bold px-1.5 h-4 rounded-full flex items-center justify-center min-w-[16px] animate-pulse">
                {queueCount}
              </span>
            )}
          </div>
          <span className="ml-1">Fila de Espera</span>
        </button>
      </div>

      {/* Quick Action: Pull from Queue */}
      {activeTab === ChatStatus.ACTIVE && queueCount > 0 && nextQueueChat && (
        <div className="p-3 bg-slate-800/50 border-b border-gray-700 shrink-0 animate-in fade-in slide-in-from-top-2">
          <button
            onClick={() => onAcceptChat(nextQueueChat.id)}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2 px-4 rounded-lg flex items-center justify-center gap-2 text-sm font-medium shadow-lg shadow-emerald-900/20 transition-all hover:scale-[1.02] active:scale-95"
          >
            <ArrowDownToLine className="w-4 h-4" />
            <span>Puxar Próximo da Fila ({queueCount})</span>
          </button>
        </div>
      )}

      {/* Search Bar & Actions */}
      <div className="p-3 border-b border-gray-700 bg-[#1f2937] shrink-0 flex gap-2">
        <div className="relative flex-1 bg-slate-800 rounded-lg px-3 py-2 border border-slate-700 focus-within:border-sky-500/50 transition-colors">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input 
            type="text" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar nome ou número..." 
            className="bg-transparent border-none outline-none text-sm w-full pl-6 text-gray-200 placeholder-gray-500 focus:ring-0"
          />
        </div>
        <div className="flex gap-1">
          <button onClick={onCreateNewChat} title="Novo Chat" className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-gray-300 p-2 rounded-lg transition-colors">
              <MessageCirclePlus className="w-5 h-5" />
          </button>
          <button onClick={onSimulateIncoming} title="Simular Cliente" className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-400 p-2 rounded-lg transition-colors relative">
              <UserPlus className="w-5 h-5" />
              {queueCount === 0 && activeTab === ChatStatus.QUEUE && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-sky-500 rounded-full animate-ping"></span>
              )}
          </button>
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#1f2937]">
        {filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 p-4 text-center">
            {activeTab === ChatStatus.QUEUE ? (
              <>
                <div className="bg-slate-800 p-4 rounded-full mb-3">
                  <Check className="w-8 h-8 opacity-50 text-emerald-500" />
                </div>
                <p className="text-sm">A fila está vazia!</p>
              </>
            ) : (
              <>
                <div className="bg-slate-800 p-4 rounded-full mb-3">
                  <MessageSquare className="w-8 h-8 opacity-50 text-gray-400" />
                </div>
                <p className="text-sm">Você não tem atendimentos ativos.</p>
                {queueCount > 0 && (
                   <p className="text-xs text-gray-500 mt-2">
                     <span className="text-red-400 font-bold">{queueCount}</span> clientes aguardam na fila.
                   </p>
                )}
              </>
            )}
          </div>
        ) : (
          filteredChats.map((chat) => (
            <div 
              key={chat.id} 
              className={`group flex items-center px-4 py-3.5 cursor-pointer border-b border-gray-800/50 hover:bg-slate-800/80 transition-all relative
              ${chat.id === activeChatId ? 'bg-slate-800 border-l-[3px] border-l-sky-500 pl-[13px]' : 'border-l-[3px] border-l-transparent pl-[13px]'}`}
              onClick={() => onSelectChat(chat.id)}
            >
              <div className="relative w-11 h-11 mr-3 shrink-0">
                <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center text-lg font-semibold text-gray-300 overflow-hidden ring-2 ring-transparent group-hover:ring-slate-600 transition-all">
                   {chat.contact.avatar ? (
                     <img src={chat.contact.avatar} alt={chat.contact.name} className="w-full h-full object-cover" />
                   ) : (
                     chat.contact.name.charAt(0)
                   )}
                </div>
                {chat.contact.isOnline && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-[#1f2937]"></div>
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <h3 className={`font-medium text-[15px] truncate max-w-[70%] ${chat.id === activeChatId ? 'text-white' : 'text-gray-200 group-hover:text-white'}`}>
                    {chat.contact.name}
                  </h3>
                  <div className="flex flex-col items-end">
                    <span className={`text-[11px] shrink-0 ${chat.id === activeChatId ? 'text-sky-400' : 'text-gray-500'}`}>
                      {formatTime(chat.lastMessageTimestamp)}
                    </span>
                  </div>
                </div>
                
                <div className="flex justify-between items-center h-5">
                  <p className="text-sm text-gray-400 truncate max-w-[85%] group-hover:text-gray-300 transition-colors">
                    {chat.typing ? (
                      <span className="text-sky-400 font-medium">digitando...</span>
                    ) : (
                      <span>{chat.messages[chat.messages.length - 1]?.content || 'Nova conversa'}</span>
                    )}
                  </p>
                  {chat.unreadCount > 0 && (
                    <span className="bg-sky-600 text-white text-[10px] font-bold px-1.5 h-4 rounded-full flex items-center justify-center min-w-[16px]">
                      {chat.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ChatSidebar;
