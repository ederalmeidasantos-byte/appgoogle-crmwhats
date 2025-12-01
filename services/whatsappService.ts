import { AppSettings, Message, MessageType, MessageStatus } from "../types";

const GRAPH_API_URL = "https://graph.facebook.com/v17.0";

// Interface para o Payload de Webhook do WhatsApp
export interface WhatsAppWebhookPayload {
  object: string;
  entry: {
    id: string;
    changes: {
      value: {
        messaging_product: string;
        metadata: { display_phone_number: string; phone_number_id: string };
        contacts?: { profile: { name: string }; wa_id: string }[];
        messages?: {
          from: string;
          id: string;
          timestamp: string;
          text?: { body: string };
          image?: { id: string; mime_type: string };
          audio?: { id: string; mime_type: string };
          document?: { id: string; mime_type: string };
          type: string;
        }[];
        statuses?: {
          id: string;
          status: 'sent' | 'delivered' | 'read' | 'failed';
          timestamp: string;
          recipient_id: string;
        }[];
      };
      field: string;
    }[];
  }[];
}

export type WebhookEvent = 
  | { type: 'message'; contact: { name: string; phoneNumber: string; id: string }; message: { content: string; msgType: MessageType; id: string; timestamp: number } }
  | { type: 'status'; id: string; status: MessageStatus; timestamp: number };

/**
 * Faz upload de mídia para a API do WhatsApp
 */
export const uploadMedia = async (settings: AppSettings, file: File): Promise<string | null> => {
  if (!settings.whatsappToken || !settings.phoneNumberId) return null;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('messaging_product', 'whatsapp');

  try {
    const response = await fetch(`${GRAPH_API_URL}/${settings.phoneNumberId}/media`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${settings.whatsappToken}`,
      },
      body: formData
    });
    
    const data = await response.json();
    if (data.id) {
      return data.id;
    } else {
      console.error("Erro no upload de mídia:", data);
      return null;
    }
  } catch (error) {
    console.error("Erro de rede ao fazer upload:", error);
    return null;
  }
};

/**
 * Envia uma mensagem (Texto ou Mídia) para a API do WhatsApp Business
 */
export const sendWhatsAppMessage = async (
  settings: AppSettings,
  to: string,
  content: string,
  type: MessageType,
  mediaId?: string
): Promise<boolean> => {
  if (!settings.whatsappToken || !settings.phoneNumberId) {
    console.warn("Credenciais do WhatsApp não configuradas. Mensagem enviada apenas localmente.");
    return false;
  }

  try {
    let body: any = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: to,
    };

    if (type === MessageType.TEXT) {
      body.type = "text";
      body.text = { preview_url: false, body: content };
    } else if (type === MessageType.AUDIO && mediaId) {
      body.type = "audio";
      body.audio = { id: mediaId };
    } else if (type === MessageType.IMAGE && mediaId) {
      body.type = "image";
      body.image = { id: mediaId, caption: content || "" };
    } else if (type === MessageType.DOCUMENT && mediaId) {
      body.type = "document";
      body.document = { id: mediaId, caption: content || "", filename: "arquivo" };
    } else {
      console.warn("Tipo de mensagem não suportado ou ID de mídia faltando para envio via API.");
      return false;
    }

    const response = await fetch(`${GRAPH_API_URL}/${settings.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${settings.whatsappToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Erro na API do WhatsApp:", data);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Erro de rede ao enviar para WhatsApp:", error);
    return false;
  }
};

/**
 * Analisa o payload do Webhook recebido e extrai os dados relevantes (Mensagem ou Status)
 */
export const parseWebhookMessage = (payload: WhatsAppWebhookPayload): WebhookEvent | null => {
  try {
    const change = payload.entry?.[0]?.changes?.[0]?.value;
    
    if (!change) return null;

    // Tratamento de Status (Sent, Delivered, Read)
    if (change.statuses && change.statuses.length > 0) {
      const statusUpdate = change.statuses[0];
      let mappedStatus = MessageStatus.PENDING;
      
      switch (statusUpdate.status) {
        case 'sent': mappedStatus = MessageStatus.SENT; break;
        case 'delivered': mappedStatus = MessageStatus.DELIVERED; break;
        case 'read': mappedStatus = MessageStatus.READ; break;
        case 'failed': mappedStatus = MessageStatus.FAILED; break;
      }

      return {
        type: 'status',
        id: statusUpdate.id, // ID da mensagem original
        status: mappedStatus,
        timestamp: parseInt(statusUpdate.timestamp) * 1000
      };
    }

    // Tratamento de Mensagens Recebidas
    if (change.messages && change.messages.length > 0) {
      const remoteMessage = change.messages[0];
      const contactInfo = change.contacts?.[0];

      let messageType = MessageType.TEXT;
      let content = "";

      if (remoteMessage.type === "text") {
        content = remoteMessage.text?.body || "";
      } else if (remoteMessage.type === "image") {
        messageType = MessageType.IMAGE;
        content = remoteMessage.image?.id || "Imagem recebida"; 
      } else if (remoteMessage.type === "audio") {
        messageType = MessageType.AUDIO;
        content = remoteMessage.audio?.id || "Áudio recebido";
      } else if (remoteMessage.type === "document") {
        messageType = MessageType.DOCUMENT;
        content = remoteMessage.document?.id || "Documento recebido";
      } else {
        content = `Mensagem do tipo ${remoteMessage.type}`;
      }

      return {
        type: 'message',
        contact: {
          id: remoteMessage.from,
          name: contactInfo?.profile?.name || remoteMessage.from,
          phoneNumber: remoteMessage.from
        },
        message: {
          id: remoteMessage.id,
          content: content,
          msgType: messageType,
          timestamp: parseInt(remoteMessage.timestamp) * 1000
        }
      };
    }

    return null;

  } catch (error) {
    console.error("Erro ao processar webhook:", error);
    return null;
  }
};