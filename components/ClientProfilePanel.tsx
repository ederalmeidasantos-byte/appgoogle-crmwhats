
import React, { useState, useEffect, useMemo } from 'react';
import { Contact, ClientProfile, Address, BankData, FunnelData, ClientStatus } from '../types';
import { X, MapPin, Building2, User, Filter, Copy, Edit2, Check, Ban, Save } from 'lucide-react';

interface ClientProfilePanelProps {
  contact: Contact;
  onClose: () => void;
  onSave: (contactId: string, profile: ClientProfile) => void;
}

// Opções completas (apenas para INSS)
const ALL_PRODUCT_OPTIONS = [
  'NOVO',
  'PORTABILIDADE',
  'CARTÃO'
];

// Lista base de tabulações padrão
const BASE_TABULATION_OPTIONS = [
  'NEGOCIANDO',
  'PRÉ-APROVADO',
  'DIGITANDO',
  'EM ANÁLISE',
  'PAGO',
  'AGENDADO',
  'CANCELADO'
];

type SectionKey = 'funnel' | 'personal' | 'address' | 'bank' | null;

const ClientProfilePanel: React.FC<ClientProfilePanelProps> = ({ contact, onClose, onSave }) => {
  // Estado inicial
  // Garantir que todos os objetos aninhados existam para evitar undefined
  const initialProfile: ClientProfile = useMemo(() => {
    return contact.profile ? {
      ...contact.profile,
      address: contact.profile.address || { cep: '', street: '', number: '', neighborhood: '', city: '', state: '', complement: '' },
      bankData: contact.profile.bankData || { bank: '', agency: '', account: '', pixKey: '', pixKeyType: 'cpf' },
      funnel: contact.profile.funnel || { type: '', product: '', tabulation: '', registrationNumber: '', margin: '', salary: '', admissionDate: '' },
    } : {
      status: '',
      cpf: '',
      birthDate: '',
      motherName: '',
      identityDocument: '',
      address: { cep: '', street: '', number: '', neighborhood: '', city: '', state: '', complement: '' },
      bankData: { bank: '', agency: '', account: '', pixKey: '', pixKeyType: 'cpf' },
      funnel: { type: '', product: '', tabulation: '', registrationNumber: '', margin: '', salary: '', admissionDate: '' }
    };
  }, [contact.profile]);


  const [profile, setProfile] = useState<ClientProfile>(initialProfile);
  const [editingSection, setEditingSection] = useState<SectionKey>(null);
  const [loadingCep, setLoadingCep] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Atualiza o formulário se o contato mudar
  useEffect(() => {
    setProfile(initialProfile); // Reset profile state with new contact's data
    setEditingSection(null);
  }, [initialProfile]); // Depende do initialProfile memorizado

  // Lógica dinâmica para as opções de Produtos
  const currentProductOptions = useMemo(() => {
    const type = profile.funnel?.type;
    if (type === 'INSS') return ALL_PRODUCT_OPTIONS;
    if (type === 'CLT' || type === 'FGTS') return ['NOVO']; // CLT e FGTS apenas NOVO
    return [];
  }, [profile.funnel?.type]);

  // Lógica dinâmica para as opções de Tabulação
  const currentTabulationOptions = useMemo(() => {
    const { type, product } = profile.funnel || {};
    if (type === 'INSS' && product === 'PORTABILIDADE') {
      const options = [...BASE_TABULATION_OPTIONS];
      const insertIndex = options.indexOf('EM ANÁLISE');
      if (insertIndex !== -1) {
        options.splice(insertIndex + 1, 0, 'AG SALDO CIP', 'ATUANDO SALDO');
      }
      return options;
    }
    return BASE_TABULATION_OPTIONS;
  }, [profile.funnel?.type, profile.funnel?.product]);

  const handleChange = (section: 'personal' | 'funnel' | 'address' | 'bank', field: string, value: string) => {
    setProfile(prev => {
      const newProfile = { ...prev };

      // Garante que o objeto aninhado exista
      if (!newProfile[section]) {
        if (section === 'funnel') newProfile.funnel = { type: '', product: '', tabulation: '', registrationNumber: '', margin: '', salary: '', admissionDate: '' };
        if (section === 'address') newProfile.address = { cep: '', street: '', number: '', neighborhood: '', city: '', state: '', complement: '' };
        if (section === 'bank') newProfile.bankData = { bank: '', agency: '', account: '', pixKey: '', pixKeyType: 'cpf' };
      }

      // Tratamento especial para campos que são diretamente propriedades de ClientProfile
      if (section === 'personal') {
        if (field === 'status') (newProfile as any).status = value as ClientStatus;
        else if (field === 'cpf') newProfile.cpf = value;
        else if (field === 'birthDate') newProfile.birthDate = value;
        else if (field === 'motherName') newProfile.motherName = value;
        else if (field === 'identityDocument') newProfile.identityDocument = value;
      } else {
        // Campos de objetos aninhados
        (newProfile[section] as any)[field] = value;
      }

      // Lógica de reset para produto e tabulação se o funil mudar
      if (section === 'funnel' && field === 'type') {
        const newFunnel = newProfile.funnel!;
        // Se o tipo de funil mudar, resetar o produto e a tabulação
        if (newFunnel.type !== value) {
          newFunnel.product = '';
          newFunnel.tabulation = '';
        }
        newFunnel.type = value as FunnelData['type'];
      }
      if (section === 'funnel' && field === 'product') {
        const newFunnel = newProfile.funnel!;
        newFunnel.product = value as FunnelData['product'];
        // Se o produto não for compatível com o tipo de funil, resetar
        if (!currentProductOptions.includes(value)) {
          newFunnel.product = '';
        }
        newFunnel.tabulation = ''; // Resetar tabulação ao mudar produto
      }
      if (section === 'funnel' && field === 'tabulation') {
        newProfile.funnel!.tabulation = value;
      }
      return newProfile;
    });
  };

  const handleBlurCep = async () => {
    if (!profile.address?.cep || profile.address.cep.length !== 8) return;
    setLoadingCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${profile.address.cep}/json/`);
      const data = await response.json();
      if (data && !data.erro) {
        setProfile(prev => ({
          ...prev,
          address: {
            ...prev.address!,
            street: data.logradouro,
            neighborhood: data.bairro,
            city: data.localidade,
            state: data.uf,
          }
        }));
      } else {
        alert("CEP não encontrado.");
      }
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
      alert("Erro ao buscar CEP.");
    } finally {
      setLoadingCep(false);
    }
  };

  const handleSaveSection = (section: SectionKey) => {
    if (!section) return; // Should not happen

    // Ensure all nested objects are present before saving
    const profileToSave: ClientProfile = {
      ...profile,
      address: profile.address || initialProfile.address,
      bankData: profile.bankData || initialProfile.bankData,
      funnel: profile.funnel || initialProfile.funnel,
    };
    onSave(contact.id, profileToSave);
    setEditingSection(null); // Sair do modo de edição
  };

  const handleCancelEdit = () => {
    setProfile(initialProfile); // Volta aos dados originais
    setEditingSection(null);
  };

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const FieldRow: React.FC<{ label: string; value: string; fieldName: string }> = ({ label, value, fieldName }) => (
    <div className="flex justify-between items-center py-2 group">
      <span className="text-gray-600 text-sm font-medium">{label}:</span>
      <div className="flex items-center gap-2">
        <span className="text-gray-800 text-sm">{value || 'Não informado'}</span>
        <button
          onClick={() => copyToClipboard(value, fieldName)}
          className="p-1 rounded-full text-gray-400 hover:bg-gray-200 hover:text-blue-600 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
          title={`Copiar ${label}`}
        >
          {copiedField === fieldName ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
        </button>
      </div>
    </div>
  );

  const renderSectionHeader = (sectionKey: SectionKey, title: string, Icon: React.ElementType) => (
    <div className="flex justify-between items-center mb-4">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-800">
        <Icon className="w-5 h-5 text-blue-600" />
        {title}
      </h3>
      {editingSection === sectionKey ? (
        <div className="flex gap-2">
          <button
            onClick={handleCancelEdit}
            className="px-3 py-1 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Ban className="w-4 h-4 mr-1 inline-block" /> Cancelar
          </button>
          <button
            onClick={() => handleSaveSection(sectionKey)}
            className="px-3 py-1 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors shadow-sm"
          >
            <Save className="w-4 h-4 mr-1 inline-block" /> Salvar
          </button>
        </div>
      ) : (
        <button
          onClick={() => setEditingSection(sectionKey)}
          className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100 hover:text-blue-600 transition-colors"
          title="Editar seção"
        >
          <Edit2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const InputField: React.FC<{
    label: string;
    name: string;
    value: string | undefined;
    onChange: (value: string) => void;
    type?: string;
    placeholder?: string;
    readOnly?: boolean;
    onBlur?: () => void;
    options?: { value: string; label: string }[];
  }> = ({ label, name, value, onChange, type = 'text', placeholder, readOnly, onBlur, options }) => (
    <div className="space-y-1">
      <label htmlFor={name} className="text-sm font-medium text-gray-700">{label}</label>
      {options ? (
        <select
          id={name}
          name={name}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none transition-all text-sm"
          disabled={readOnly}
        >
          <option value="" disabled>Selecione</option>
          {options.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      ) : (
        <input
          id={name}
          type={type}
          name={name}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          readOnly={readOnly}
          className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none transition-all text-sm disabled:bg-gray-100"
        />
      )}
    </div>
  );


  return (
    <div className="relative w-full md:w-[400px] bg-gray-50 h-full flex flex-col border-l border-gray-200 shadow-lg md:shadow-none animate-in slide-in-from-right-full md:slide-in-from-right-40 duration-300 ease-out">
      {/* Header */}
      <div className="h-16 bg-white px-4 flex items-center justify-between shadow-sm border-b border-gray-200 shrink-0">
        <h2 className="text-lg font-semibold text-gray-800">Dados do Cliente</h2>
        <button onClick={onClose} className="p-2 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Profile Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">

        {/* Card: Status da Proposta */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm">
          {renderSectionHeader('personal', 'Status da Proposta', Filter)}
          {editingSection === 'personal' ? (
            <div className="grid grid-cols-1 gap-4">
              <InputField
                label="Status"
                name="status"
                value={profile.status}
                onChange={(val) => handleChange('personal', 'status', val)}
                options={[
                  { value: '', label: 'Selecione o Status' },
                  { value: 'SIMULANDO', label: 'Simulando' },
                  { value: 'AG. ASSINATURA', label: 'Aguardando Assinatura' },
                  { value: 'EM ANALISE', label: 'Em Análise' },
                  { value: 'AG. AVERBAÇÃO', label: 'Aguardando Averbação' },
                  { value: 'PAGO', label: 'Pago' },
                  { value: 'AGENDADO', label: 'Agendado' },
                  { value: 'CANCELADO', label: 'Cancelado' },
                ]}
              />
            </div>
          ) : (
            <FieldRow label="Status" value={profile.status || 'Não Definido'} fieldName="status" />
          )}
        </div>


        {/* Card: Dados Pessoais */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm">
          {renderSectionHeader('personal', 'Dados Pessoais', User)}
          {editingSection === 'personal' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField label="CPF" name="cpf" value={profile.cpf} onChange={(val) => handleChange('personal', 'cpf', val)} placeholder="000.000.000-00" />
              <InputField label="Data de Nascimento" name="birthDate" value={profile.birthDate} onChange={(val) => handleChange('personal', 'birthDate', val)} type="date" />
              <InputField label="Nome da Mãe" name="motherName" value={profile.motherName} onChange={(val) => handleChange('personal', 'motherName', val)} placeholder="Nome completo da mãe" />
              <InputField label="Identidade" name="identityDocument" value={profile.identityDocument} onChange={(val) => handleChange('personal', 'identityDocument', val)} placeholder="RG ou outro documento" />
            </div>
          ) : (
            <div>
              <FieldRow label="Nome" value={contact.name} fieldName="contactName" />
              <FieldRow label="Telefone" value={contact.phoneNumber} fieldName="contactPhone" />
              <FieldRow label="CPF" value={profile.cpf} fieldName="cpf" />
              <FieldRow label="Nascimento" value={profile.birthDate} fieldName="birthDate" />
              <FieldRow label="Nome da Mãe" value={profile.motherName} fieldName="motherName" />
              <FieldRow label="Identidade" value={profile.identityDocument} fieldName="identityDocument" />
            </div>
          )}
        </div>

        {/* Card: Funil de Vendas (Convênio, Produto, Tabulação) */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm">
          {renderSectionHeader('funnel', 'Funil de Vendas', Filter)}
          {editingSection === 'funnel' ? (
            <div className="grid grid-cols-1 gap-4">
              <InputField
                label="Convênio"
                name="type"
                value={profile.funnel?.type}
                onChange={(val) => handleChange('funnel', 'type', val)}
                options={[
                  { value: '', label: 'Selecione o Convênio' },
                  { value: 'CLT', label: 'CLT' },
                  { value: 'INSS', label: 'INSS' },
                  { value: 'SIAPE', label: 'SIAPE' },
                  { value: 'FGTS', label: 'FGTS' },
                ]}
              />
              <InputField
                label="Produto"
                name="product"
                value={profile.funnel?.product}
                onChange={(val) => handleChange('funnel', 'product', val)}
                options={[
                  { value: '', label: 'Selecione o Produto' },
                  ...currentProductOptions.map(p => ({ value: p, label: p }))
                ]}
                readOnly={!profile.funnel?.type}
              />
              <InputField
                label="Tabulação"
                name="tabulation"
                value={profile.funnel?.tabulation}
                onChange={(val) => handleChange('funnel', 'tabulation', val)}
                options={[
                  { value: '', label: 'Selecione a Tabulação' },
                  ...currentTabulationOptions.map(t => ({ value: t, label: t }))
                ]}
                readOnly={!profile.funnel?.product}
              />
              <InputField label="Matrícula" name="registrationNumber" value={profile.funnel?.registrationNumber} onChange={(val) => handleChange('funnel', 'registrationNumber', val)} placeholder="Número de Matrícula" />
              <InputField label="Margem" name="margin" value={profile.funnel?.margin} onChange={(val) => handleChange('funnel', 'margin', val)} placeholder="Margem disponível" />
              <InputField label="Salário" name="salary" value={profile.funnel?.salary} onChange={(val) => handleChange('funnel', 'salary', val)} placeholder="Salário Bruto" />
              <InputField label="Data Admissão" name="admissionDate" value={profile.funnel?.admissionDate} onChange={(val) => handleChange('funnel', 'admissionDate', val)} type="date" />
            </div>
          ) : (
            <div>
              <FieldRow label="Convênio" value={profile.funnel?.type} fieldName="funnelType" />
              <FieldRow label="Produto" value={profile.funnel?.product} fieldName="funnelProduct" />
              <FieldRow label="Tabulação" value={profile.funnel?.tabulation} fieldName="funnelTabulation" />
              <FieldRow label="Matrícula" value={profile.funnel?.registrationNumber} fieldName="funnelRegNum" />
              <FieldRow label="Margem" value={profile.funnel?.margin} fieldName="funnelMargin" />
              <FieldRow label="Salário" value={profile.funnel?.salary} fieldName="funnelSalary" />
              <FieldRow label="Admissão" value={profile.funnel?.admissionDate} fieldName="funnelAdmission" />
            </div>
          )}
        </div>

        {/* Card: Endereço */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm">
          {renderSectionHeader('address', 'Endereço', MapPin)}
          {editingSection === 'address' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField label="CEP" name="cep" value={profile.address?.cep} onChange={(val) => handleChange('address', 'cep', val)} onBlur={handleBlurCep} placeholder="00000-000" readOnly={loadingCep} />
              <InputField label="Rua" name="street" value={profile.address?.street} onChange={(val) => handleChange('address', 'street', val)} placeholder="Nome da Rua" readOnly={loadingCep} />
              <InputField label="Número" name="number" value={profile.address?.number} onChange={(val) => handleChange('address', 'number', val)} placeholder="123" />
              <InputField label="Bairro" name="neighborhood" value={profile.address?.neighborhood} onChange={(val) => handleChange('address', 'neighborhood', val)} placeholder="Nome do Bairro" readOnly={loadingCep} />
              <InputField label="Cidade" name="city" value={profile.address?.city} onChange={(val) => handleChange('address', 'city', val)} placeholder="Nome da Cidade" readOnly={loadingCep} />
              <InputField label="Estado" name="state" value={profile.address?.state} onChange={(val) => handleChange('address', 'state', val)} placeholder="UF" readOnly={loadingCep} />
              <div className="md:col-span-2">
                <InputField label="Complemento" name="complement" value={profile.address?.complement} onChange={(val) => handleChange('address', 'complement', val)} placeholder="Apto, Bloco, etc." />
              </div>
            </div>
          ) : (
            <div>
              <FieldRow label="CEP" value={profile.address?.cep} fieldName="addressCep" />
              <FieldRow label="Rua" value={profile.address?.street} fieldName="addressStreet" />
              <FieldRow label="Número" value={profile.address?.number} fieldName="addressNumber" />
              <FieldRow label="Bairro" value={profile.address?.neighborhood} fieldName="addressNeighborhood" />
              <FieldRow label="Cidade" value={profile.address?.city} fieldName="addressCity" />
              <FieldRow label="Estado" value={profile.address?.state} fieldName="addressState" />
              <FieldRow label="Complemento" value={profile.address?.complement} fieldName="addressComplement" />
            </div>
          )}
        </div>

        {/* Card: Dados Bancários */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm">
          {renderSectionHeader('bank', 'Dados Bancários', Building2)}
          {editingSection === 'bank' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField label="Banco" name="bank" value={profile.bankData?.bank} onChange={(val) => handleChange('bank', 'bank', val)} placeholder="Nome do Banco" />
              <InputField label="Agência" name="agency" value={profile.bankData?.agency} onChange={(val) => handleChange('bank', 'agency', val)} placeholder="0000" />
              <InputField label="Conta" name="account" value={profile.bankData?.account} onChange={(val) => handleChange('bank', 'account', val)} placeholder="00000-0" />
              <InputField label="Chave Pix" name="pixKey" value={profile.bankData?.pixKey} onChange={(val) => handleChange('bank', 'pixKey', val)} placeholder="Chave PIX" />
              <InputField
                label="Tipo da Chave Pix"
                name="pixKeyType"
                value={profile.bankData?.pixKeyType}
                onChange={(val) => handleChange('bank', 'pixKeyType', val)}
                options={[
                  { value: 'cpf', label: 'CPF' },
                  { value: 'phone', label: 'Telefone' },
                  { value: 'email', label: 'E-mail' },
                  { value: 'random', label: 'Aleatória' },
                  { value: 'cnpj', label: 'CNPJ' },
                ]}
              />
            </div>
          ) : (
            <div>
              <FieldRow label="Banco" value={profile.bankData?.bank} fieldName="bankName" />
              <FieldRow label="Agência" value={profile.bankData?.agency} fieldName="bankAgency" />
              <FieldRow label="Conta" value={profile.bankData?.account} fieldName="bankAccount" />
              <FieldRow label="Chave Pix" value={profile.bankData?.pixKey} fieldName="bankPixKey" />
              <FieldRow label="Tipo da Chave Pix" value={profile.bankData?.pixKeyType} fieldName="bankPixKeyType" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientProfilePanel;
