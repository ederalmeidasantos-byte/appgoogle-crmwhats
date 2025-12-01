
export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  AUDIO = 'audio',
  DOCUMENT = 'document',
  VIDEO = 'video'
}

export enum MessageStatus {
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed'
}

export enum ChatStatus {
  QUEUE = 'queue',
  ACTIVE = 'active',
  RESOLVED = 'resolved'
}

export interface Attachment {
  id: string;
  type: MessageType;
  url: string;
  name?: string;
  mimeType?: string;
  size?: number;
  data?: string; // Base64 for Gemini
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string; // 'me' or contactId
  content?: string;
  type: MessageType;
  timestamp: number;
  status: MessageStatus;
  attachment?: Attachment;
}

// Interfaces do CRM (Dados do Cliente)
export interface Address {
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  complement?: string;
}

export interface BankData {
  bank: string;
  agency: string;
  account: string;
  pixKey: string;
  pixKeyType: 'cpf' | 'phone' | 'email' | 'random' | 'cnpj';
}

export interface FunnelData {
  type: 'CLT' | 'INSS' | 'SIAPE' | 'FGTS' | ''; // Adicionado FGTS
  product: 'NOVO' | 'PORTABILIDADE' | 'CARTÃO' | '';
  tabulation: string;
  registrationNumber: string;
  margin: string;
  salary: string;
  admissionDate?: string;
}

// ClientStatus mantido para retrocompatibilidade se necessário
export type ClientStatus = 'SIMULANDO' | 'AG. ASSINATURA' | 'EM ANALISE' | 'AG. AVERBAÇÃO' | 'PAGO' | 'AGENDADO' | 'CANCELADO' | '';

export interface ClientProfile {
  status: ClientStatus;
  cpf: string;
  birthDate: string;
  motherName: string;
  identityDocument: string;
  address: Address;
  bankData: BankData;
  funnel: FunnelData;
}

export interface Contact {
  id: string;
  name: string;
  avatar: string;
  phoneNumber: string;
  isOnline: boolean;
  lastSeen?: string;
  profile?: ClientProfile;
}

export interface User {
  id: string;
  name: string;
  avatar?: string;
}

export interface Chat {
  id: string;
  contact: Contact;
  messages: Message[];
  unreadCount: number;
  lastMessageTimestamp: number;
  typing?: boolean;
  status: ChatStatus;
  department?: string;
  attendantId?: string | null; // ID do atendente responsável
}

export interface AppSettings {
  whatsappToken: string;
  phoneNumberId: string;
  businessAccountId: string;
}
