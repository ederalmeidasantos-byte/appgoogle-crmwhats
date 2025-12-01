
import React, { useState, useRef, useEffect } from 'react';
import { Chat, ChatStatus, MessageType, ClientProfile } from '../types';
import MessageItem from './MessageItem';
import ClientProfilePanel from './ClientProfilePanel';
import { 
  Send, Mic, Paperclip, MoreVertical, 
  Image as ImageIcon, FileText, ArrowLeft, StopCircle, CheckCircle, UserPlus, User, XCircle
} from 'lucide-react';

interface ChatWindowProps {
  chat: Chat | undefined;
  onSendMessage: (content: string, type: MessageType, file?: File) => void;
  onBack: () => void;
  onResolveChat: (chatId: string) => void;
  onAcceptChat: (chatId: string) => void;
  onUpdateContactProfile?: (contactId: string, profile: ClientProfile) => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ 
  chat, 
  onSendMessage, 
  onBack, 
  onResolveChat, 
  onAcceptChat,
  onUpdateContactProfile
}) => {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.messages, chat?.typing]);

  // Audio recording logic
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], 'audio_recording.webm', { type: 'audio/webm' });
        onSendMessage('', MessageType.AUDIO, file);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Não foi possível acessar o microfone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const handleSend = () => {
    if (inputText.trim()) {
      onSendMessage(inputText, MessageType.TEXT);
      setInputText('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const type = file.type.startsWith('image/') ? MessageType.IMAGE : MessageType.DOCUMENT;
      onSendMessage('', type, file);
      setShowAttachMenu(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!chat) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-gray-50 text-gray-500 border-l border-gray-200">
        <div className="w-64 h-64 bg-gray-100 rounded-full flex items-center justify-center mb-6">
           <img src="https://cdni.iconscout.com/illustration/premium/thumb/web-chat-illustration-download-in-svg-png-gif-file-formats--message-conversation-social-media-communication-pack-network-illustrations-6403816.png?f=webp" alt="No Chat" className="w-48 opacity-50 grayscale" />
        </div>
        <h2 className="text-2xl font-light text-gray-600 mb-2">WhatsApp Mensagens</h2>
        <p className="text-sm text-gray-400">Selecione um contato para começar a conversar</p>
      </div>
    );
  }

  const isQueue = chat.status === ChatStatus.QUEUE;
  const isResolved = chat.status === ChatStatus.RESOLVED;
  const canInteract = !isQueue && !isResolved;

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col h-full bg-gray-50 relative min-w-0">
        {/* Header */}
        <div className="h-16 bg-white px-4 py-2 flex items-center justify-between shadow-sm border-b border-gray-200 z-10 shrink-0">
          <div className="flex items-center">
            <button onClick={onBack} className="md:hidden mr-2 text-gray-500">
              <ArrowLeft className="w-6 h-6" />
            </button>
            
            <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden mr-3">
              {chat.contact.avatar ? (
                <img src={chat.contact.avatar} alt={chat.contact.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500 font-bold">
                  {chat.contact.name.charAt(0)}
                </div>
              )}
            </div>
            
            <div className="flex flex-col">
              <h2 className="font-semibold text-gray-800 text-sm md:text-base leading-tight">
                {chat.contact.name}
              </h2>
              <p className="text-xs text-gray-500">
                {chat.contact.phoneNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
             {canInteract && (
                <button 
                  onClick={() => onResolveChat(chat.id)}
                  className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-semibold hover:bg-red-100 hover:text-red-700 transition-all border border-red-100 shadow-sm z-30 cursor-pointer"
                  title="Finalizar e Arquivar Atendimento"
                >
                  <XCircle className="w-4 h-4" />
                  <span className="hidden md:inline">Encerrar Conversa</span>
                  <span className="md:hidden">Encerrar</span>
                </button>
             )}
             
             {/* Profile Toggle Button - Colored */}
             <button 
                onClick={() => setShowProfilePanel(!showProfilePanel)}
                className={`p-2 rounded-full transition-colors border ${
                  showProfilePanel 
                    ? 'bg-blue-100 text-blue-700 border-blue-300' 
                    : 'text-blue-600 bg-blue-50/50 border-transparent hover:bg-blue-100'
                }`}
                title="Dados do Cliente (CRM)"
             >
                <User className="w-5 h-5" />
             </button>

             <button className="text-gray-400 hover:bg-gray-100 p-2 rounded-full transition-colors">
                <MoreVertical className="w-5 h-5" />
             </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-gray-50">
          {chat.messages.map((msg) => (
            <MessageItem key={msg.id} message={msg} />
          ))}
          {chat.typing && (
             <div className="flex justify-start mb-3 animate-in fade-in slide-in-from-bottom-2">
                <div className="bg-white text-gray-500 px-4 py-3 rounded-2xl rounded-tl-none shadow-sm border border-gray-100 flex items-center gap-1 text-xs font-medium">
                   <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-0"></span>
                   <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-150"></span>
                   <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-300"></span>
                </div>
             </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Footer / Input Area */}
        <div className="min-h-[64px] bg-white px-4 py-2 border-t border-gray-200 flex items-center gap-2 relative z-20">
          
          {isQueue ? (
             <div className="w-full flex items-center justify-center py-2">
               <button 
                 onClick={() => onAcceptChat(chat.id)}
                 className="bg-sky-500 hover:bg-sky-600 text-white font-semibold py-3 px-8 rounded-full shadow-lg shadow-sky-500/30 flex items-center gap-2 transition-all transform hover:scale-105"
               >
                 <UserPlus className="w-5 h-5" />
                 Puxar Atendimento
               </button>
             </div>
          ) : isResolved ? (
             <div className="w-full text-center py-3 bg-gray-50 rounded-lg border border-gray-100 text-gray-500 text-sm flex items-center justify-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Este atendimento foi finalizado.
             </div>
          ) : (
            <>
              {/* Attachment Menu */}
              {showAttachMenu && (
                <div className="absolute bottom-16 left-4 bg-white rounded-xl shadow-xl border border-gray-100 p-2 flex flex-col gap-2 animate-in fade-in zoom-in duration-200">
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-50 rounded-lg text-gray-700 transition-colors"
                  >
                    <div className="p-2 bg-purple-100 text-purple-600 rounded-full">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-medium">Fotos e vídeos</span>
                  </button>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-3 w-full px-4 py-2 hover:bg-gray-50 rounded-lg text-gray-700 transition-colors"
                  >
                    <div className="p-2 bg-indigo-100 text-indigo-600 rounded-full">
                      <FileText className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-medium">Documento</span>
                  </button>
                </div>
              )}
              <input 
                type="file" 
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileSelect}
              />

              <button 
                onClick={() => setShowAttachMenu(!showAttachMenu)}
                className={`p-2 rounded-full transition-colors ${showAttachMenu ? 'bg-gray-100 text-gray-600' : 'text-gray-400 hover:bg-gray-100'}`}
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <div className="flex-1 bg-white border border-gray-200 rounded-lg flex items-center px-4 py-2 focus-within:ring-2 focus-within:ring-sky-100 focus-within:border-sky-300 transition-all">
                 <input 
                    type="text" 
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Digite sua mensagem..."
                    className="w-full bg-transparent border-none outline-none text-gray-700 placeholder-gray-400 text-sm"
                 />
              </div>

              {inputText.trim() ? (
                <button 
                  onClick={handleSend}
                  className="p-3 bg-sky-400 hover:bg-sky-500 text-white rounded-lg shadow-sm transition-colors"
                >
                  <Send className="w-5 h-5" />
                </button>
              ) : (
                <button 
                  onClick={isRecording ? stopRecording : startRecording}
                  className={`p-3 rounded-full transition-all shadow-sm ${
                    isRecording 
                      ? 'bg-red-500 text-white animate-pulse' 
                      : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                   {isRecording ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              )}

              {isRecording && (
                <span className="absolute bottom-20 left-1/2 transform -translate-x-1/2 bg-red-100 text-red-600 px-3 py-1 rounded-full text-xs font-mono">
                  {formatTime(recordingTime)}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right Side - Client Profile Panel */}
      {showProfilePanel && onUpdateContactProfile && (
        <div className="absolute inset-0 md:relative md:inset-auto z-40 md:z-auto h-full">
           <ClientProfilePanel 
             contact={chat.contact} 
             onClose={() => setShowProfilePanel(false)}
             onSave={onUpdateContactProfile}
           />
        </div>
      )}
    </div>
  );
};

export default ChatWindow;
