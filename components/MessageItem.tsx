
import React from 'react';
import { Message, MessageType, MessageStatus } from '../types';
import { Check, CheckCheck, FileText, Download, Play, Clock, AlertCircle } from 'lucide-react';

interface MessageItemProps {
  message: Message;
}

const MessageItem: React.FC<MessageItemProps> = ({ message }) => {
  const isMe = message.senderId === 'me';
  
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderStatus = () => {
    if (!isMe) return null;
    
    // Status Icon Logic mimicking WhatsApp
    // Bubble background is Sky-500 (Blue).
    // Sent/Delivered = Light Blue/Grayish (simulating gray ticks)
    // Read = Bright Cyan/White (simulating blue ticks)
    
    const iconBaseClass = "w-3.5 h-3.5";

    switch (message.status) {
      case MessageStatus.PENDING:
        return <Clock className={`${iconBaseClass} text-sky-200/60`} />;
      
      case MessageStatus.SENT:
        // 1 Tick
        return <Check className={`${iconBaseClass} text-sky-200/70`} />;
      
      case MessageStatus.DELIVERED:
        // 2 Ticks (Gray-ish look on blue background)
        return <CheckCheck className={`${iconBaseClass} text-sky-200/70`} />;
      
      case MessageStatus.READ:
        // 2 Ticks (Bright/Blue look)
        // Using Cyan-300 to pop against the Sky-500 background like the Blue Ticks do
        return <CheckCheck className={`${iconBaseClass} text-cyan-300`} strokeWidth={2.5} />;
      
      case MessageStatus.FAILED:
        return <AlertCircle className={`${iconBaseClass} text-red-200`} />;
        
      default:
        return <Clock className={`${iconBaseClass} text-sky-200/60`} />;
    }
  };

  const renderContent = () => {
    switch (message.type) {
      case MessageType.IMAGE:
        return (
          <div className="mb-1">
            <img 
              src={message.attachment?.url} 
              alt="Imagem" 
              className="rounded-lg max-w-full max-h-[300px] object-cover cursor-pointer hover:opacity-95 transition-opacity"
            />
            {message.content && <p className="mt-2 text-sm">{message.content}</p>}
          </div>
        );
      
      case MessageType.AUDIO:
        return (
          <div className="min-w-[200px] py-1 flex items-center gap-2">
            <div className={`p-2 rounded-full cursor-pointer hover:bg-black/10 transition-colors ${isMe ? 'bg-white/20' : 'bg-gray-100'}`}>
               <Play className={`w-4 h-4 ${isMe ? 'fill-white text-white' : 'fill-gray-600 text-gray-600'}`} />
            </div>
            {/* Simple audio visualizer placeholder */}
            <div className="flex-1 h-8 flex items-center gap-0.5 opacity-80">
                {[...Array(18)].map((_, i) => (
                    <div 
                      key={i} 
                      className={`w-1 rounded-full ${isMe ? 'bg-white' : 'bg-gray-400'}`} 
                      style={{
                        height: `${30 + Math.random() * 70}%`,
                        opacity: Math.random() > 0.5 ? 1 : 0.6
                      }}
                    ></div>
                ))}
            </div>
          </div>
        );
      
      case MessageType.DOCUMENT:
        return (
          <div className={`flex items-center p-3 rounded-lg mb-1 max-w-xs ${isMe ? 'bg-black/10' : 'bg-black/5'}`}>
            <div className="bg-red-500 text-white p-2.5 rounded-lg mr-3 shadow-sm">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 mr-2 overflow-hidden">
              <p className="font-medium text-sm truncate" title={message.attachment?.name}>
                {message.attachment?.name || 'Documento'}
              </p>
              <p className="text-[10px] uppercase tracking-wide opacity-70">
                {message.attachment?.mimeType?.split('/')[1] || 'FILE'} • {message.attachment?.size ? `${Math.round(message.attachment.size / 1024)} KB` : 'UNK'}
              </p>
            </div>
            <a 
              href={message.attachment?.url} 
              download={message.attachment?.name} 
              className={`p-2 rounded-full hover:bg-black/10 transition-colors ${isMe ? 'text-white' : 'text-gray-500'}`}
              title="Baixar"
            >
              <Download className="w-5 h-5" />
            </a>
          </div>
        );

      default:
        return <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.content}</p>;
    }
  };

  return (
    <div className={`flex w-full mb-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
      <div 
        className={`relative max-w-[85%] md:max-w-[65%] px-3 py-2 shadow-sm
        ${isMe 
          ? 'bg-sky-500 text-white rounded-xl rounded-tr-none' 
          : 'bg-white text-gray-800 border border-gray-100 rounded-xl rounded-tl-none'}
        `}
      >
        {renderContent()}
        
        <div className={`flex items-center justify-end text-[10px] mt-1 space-x-1 select-none
          ${isMe ? 'text-sky-100' : 'text-gray-400'}`}>
          <span className="opacity-80">{formatTime(message.timestamp)}</span>
          <span className="ml-0.5">{renderStatus()}</span>
        </div>
      </div>
    </div>
  );
};

export default MessageItem;
