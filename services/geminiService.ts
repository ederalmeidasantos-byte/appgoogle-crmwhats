import { GoogleGenAI, GenerateContentResponse, Part } from "@google/genai";
import { Message, MessageType } from "../types";

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Simulates a response from a contact using Gemini.
 * It takes the conversation history to maintain context.
 */
export const generateReply = async (
  contactName: string,
  history: Message[],
  incomingMessage: string,
  incomingImageBase64?: string
): Promise<string> => {
  try {
    const modelId = "gemini-2.5-flash"; // Fast and capable for chat
    
    // Construct the prompt context
    const systemInstruction = `
      Você está simulando uma pessoa chamada ${contactName} em uma conversa de WhatsApp.
      Responda de forma natural, informal e direta, como alguém faria em um chat rápido.
      Use gírias brasileiras leves se apropriado para o contexto.
      Não seja robótico. Mantenha as respostas curtas (máximo 2-3 frases), a menos que perguntem algo complexo.
      O contexto da conversa anterior será fornecido.
    `;

    // Convert chat history to simple text format for the prompt
    // (In a production app, we would use proper role/parts structure, but text summarization is fine here)
    const recentHistory = history.slice(-10).map(msg => 
      `${msg.senderId === 'me' ? 'Eu' : contactName}: ${msg.content || '[Mídia]'}`
    ).join('\n');

    const promptText = `
      Histórico da conversa:
      ${recentHistory}
      
      Nova mensagem recebida de mim: "${incomingMessage}"
      
      Responda como ${contactName}:
    `;

    let contents: { role: string, parts: Part[] } | string = promptText;

    // Handle multimodal input if image exists
    if (incomingImageBase64) {
       // Gemini needs the raw base64 data without the data:image/xyz;base64, prefix if properly parsed, 
       // but strictly speaking for the new SDK, we format it as inlineData.
       // Assuming incomingImageBase64 comes stripped or we strip it here.
       const base64Data = incomingImageBase64.split(',')[1] || incomingImageBase64;
       
       contents = {
         role: 'user',
         parts: [
           { text: promptText },
           {
             inlineData: {
               mimeType: 'image/jpeg', // Assuming jpeg for simplicity, usually detected
               data: base64Data
             }
           }
         ]
       };
    }

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelId,
      contents: [contents] as any, // Type cast to satisfy strict input requirements if needed
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 150,
      }
    });

    return response.text || "👍";

  } catch (error) {
    console.error("Error generating reply:", error);
    return "Desculpe, não consegui entender o áudio/imagem agora. Pode digitar?";
  }
};