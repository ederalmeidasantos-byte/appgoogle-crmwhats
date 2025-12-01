import React, { useState } from 'react';
import { X, Code, Play } from 'lucide-react';

interface WebhookTesterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInject: (json: string) => void;
}

const WebhookTesterModal: React.FC<WebhookTesterModalProps> = ({ isOpen, onClose, onInject }) => {
  const [jsonInput, setJsonInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleInject = () => {
    try {
      if (!jsonInput.trim()) return;
      // Validate JSON
      JSON.parse(jsonInput);
      onInject(jsonInput);
      setError(null);
      // Optional: don't close immediately to allow multiple tests
    } catch (e) {
      setError("JSON inválido. Verifique a sintaxe.");
    }
  };

  const loadExample = (type: 'text' | 'read') => {
    const timestamp = Math.floor(Date.now() / 1000);
    if (type === 'text') {
      setJsonInput(JSON.stringify({
        "object": "whatsapp_business_account",
        "entry": [{
          "id": "WHATSAPP_BUSINESS_ACCOUNT_ID",
          "changes": [{
            "value": {
              "messaging_product": "whatsapp",
              "metadata": { "display_phone_number": "15555555555", "phone_number_id": "PHONE_NUMBER_ID" },
              "contacts": [{ "profile": { "name": "Kerry Fisher" }, "wa_id": "16315551234" }],
              "messages": [{
                "from": "16315551234",
                "id": "wamid.HBgLM...",
                "timestamp": timestamp,
                "text": { "body": "Olá! Este é um teste de webhook." },
                "type": "text"
              }]
            },
            "field": "messages"
          }]
        }]
      }, null, 2));
    } else {
      setJsonInput(JSON.stringify({
        "object": "whatsapp_business_account",
        "entry": [{
          "id": "WHATSAPP_BUSINESS_ACCOUNT_ID",
          "changes": [{
            "value": {
              "messaging_product": "whatsapp",
              "metadata": { "display_phone_number": "15555555555", "phone_number_id": "PHONE_NUMBER_ID" },
              "statuses": [{
                "id": "ID_DA_SUA_MENSAGEM_AQUI",
                "status": "read",
                "timestamp": timestamp,
                "recipient_id": "16315551234",
                "conversation": { "id": "CONVERSATION_ID", "origin": { "type": "user_initiated" } },
                "pricing": { "billable": true, "pricing_model": "CBP", "category": "business_initiated" }
              }]
            },
            "field": "messages"
          }]
        }]
      }, null, 2));
    }
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        <div className="bg-slate-800 p-4 flex justify-between items-center text-white rounded-t-xl shrink-0">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Code className="w-5 h-5 text-green-400" /> Testar Webhook
          </h2>
          <button onClick={onClose} className="hover:bg-white/20 p-1 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          <p className="text-sm text-gray-600 mb-4">
            Cole aqui o payload JSON que o WhatsApp enviaria para o seu servidor. Isso permite testar mensagens recebidas e atualizações de status (lido/entregue).
          </p>

          <div className="flex gap-2 mb-3">
             <button onClick={() => loadExample('text')} className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded-md text-gray-700">
               Exemplo: Mensagem
             </button>
             <button onClick={() => loadExample('read')} className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded-md text-gray-700">
               Exemplo: Status Lido
             </button>
          </div>

          <textarea
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            className="w-full h-64 font-mono text-xs bg-slate-50 border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-green-500 outline-none resize-none"
            placeholder='{ "object": "whatsapp_business_account", ... }'
          />
          
          {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
        </div>

        <div className="p-4 border-t border-gray-100 flex justify-end gap-3 shrink-0">
           <button onClick={onClose} className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg text-sm">
             Fechar
           </button>
           <button onClick={handleInject} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium flex items-center gap-2">
             <Play className="w-4 h-4" /> Executar Payload
           </button>
        </div>
      </div>
    </div>
  );
};

export default WebhookTesterModal;