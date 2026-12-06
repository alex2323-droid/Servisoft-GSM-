import React, { useState } from 'react';
import {
  Settings,
  Plus,
  Trash2,
  Save,
  X,
  LogIn,
  LogOut,
  Database,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CatalogItemRecord,
  CatalogItemType,
  AvailabilityStatus,
  SiteConfigRecord,
  TOOL_CATEGORIES,
  LICENSE_CATEGORIES,
  TUTORIAL_CATEGORIES,
  sanitizeCatalogPayload,
} from '../utils/catalogLogic';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  catalogItems: CatalogItemRecord[];
  onSaveCatalogItem: (item: CatalogItemRecord, isNew: boolean) => Promise<void>;
  onDeleteCatalogItem: (itemId: string) => Promise<void>;
  siteConfig: SiteConfigRecord;
  onSaveSiteConfig: (config: SiteConfigRecord) => Promise<void>;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  user,
  onSignIn,
  onSignOut,
  catalogItems,
  onSaveCatalogItem,
  onDeleteCatalogItem,
  siteConfig,
  onSaveSiteConfig,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'company'>('catalog');
  const [filterType, setFilterType] = useState<CatalogItemType>('tool');
  const [editingItem, setEditingItem] = useState<CatalogItemRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [configDraft, setConfigDraft] = useState<SiteConfigRecord>(siteConfig);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const filteredItems = catalogItems.filter((i) => i.itemType === filterType);

  const startNewItem = () => {
    const defaultCategory =
      filterType === 'tool'
        ? TOOL_CATEGORIES[1]
        : filterType === 'license'
        ? LICENSE_CATEGORIES[1]
        : filterType === 'tutorial'
        ? TUTORIAL_CATEGORIES[1]
        : 'Servicio GSM';

    setIsCreatingNew(true);
    setEditingItem({
      id: `item-${Date.now()}`,
      itemType: filterType,
      title: '',
      category: defaultCategory,
      description: '',
      features: ['Característica editable 1', 'Característica editable 2'],
      priceLabel: '00.00 USD [Demo Editable]',
      durationLabel: '12 Meses [Demo]',
      availability: 'available',
      ctaMode: filterType === 'license' ? 'license' : filterType === 'tutorial' ? 'guide' : 'service',
      isDemo: true,
      isPublic: true,
      authorId: user?.uid || 'demo_admin',
    });
  };

  const handleSaveItemForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const validation = sanitizeCatalogPayload({
      ...editingItem,
      authorId: user?.uid || 'demo_admin',
    });

    if (!validation.valid) {
      setFeedbackMsg({ type: 'err', text: validation.error || 'Datos inválidos.' });
      return;
    }

    try {
      await onSaveCatalogItem(
        {
          ...editingItem,
          ...validation.sanitized!,
        },
        isCreatingNew
      );
      setFeedbackMsg({
        type: 'ok',
        text: user
          ? 'Elemento guardado y sincronizado en Firestore.'
          : 'Elemento actualizado en modo demostración local.',
      });
      setEditingItem(null);
      setIsCreatingNew(false);
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar en Firestore.',
      });
    }
  };

  const handleSaveConfigForm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSaveSiteConfig(configDraft);
      setFeedbackMsg({
        type: 'ok',
        text: user
          ? 'Datos de contacto y configuración sincronizados con Firestore.'
          : 'Configuración actualizada en modo demostración local.',
      });
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar la configuración.',
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#10102D] border border-[#3535D9]/60 rounded-xl max-w-5xl w-full p-6 space-y-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#3535D9]/20 text-[#3535D9]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 id="admin-panel-title" className="text-lg font-bold text-white">
                Panel de Administración — Servisoft GSM
              </h2>
              <p className="text-xs text-[#E5E7EB]/75">
                Edita herramientas, servicios, precios de licencias, tutoriales y datos de contacto [DEMO / Firestore]
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#E5E7EB]">
                  Conectado: <strong className="text-white">{user.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#080914] hover:bg-white/10 text-[#E5E7EB] border border-white/20 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Iniciar sesión con Google (Firestore)
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de administración"
              className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {feedbackMsg && (
          <div
            className={`p-3 rounded-lg border flex items-center justify-between text-xs ${
              feedbackMsg.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/60 border-red-500/40 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-xs underline ml-4 cursor-pointer"
            >
              Cerrar aviso
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            Administrar Catálogo (Herramientas, Servicios, Licencias, Tutoriales)
          </button>
          <button
            type="button"
            onClick={() => {
              setConfigDraft(siteConfig);
              setActiveTab('company');
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'company'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            Datos de Contacto, WhatsApp y Textos Legales
          </button>
        </div>

        {activeTab === 'catalog' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 bg-[#080914] p-1 rounded-lg border border-white/10">
                {(
                  [
                    { id: 'tool', label: 'Herramientas' },
                    { id: 'service', label: 'Servicios' },
                    { id: 'license', label: 'Licencias y Precios' },
                    { id: 'tutorial', label: 'Tutoriales' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setFilterType(t.id);
                      setEditingItem(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      filterType === t.id
                        ? 'bg-[#3535D9] text-white'
                        : 'text-[#E5E7EB] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startNewItem}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Añadir nuevo elemento
              </button>
            </div>

            {editingItem && (
              <form
                onSubmit={handleSaveItemForm}
                className="p-5 rounded-xl bg-[#080914] border border-[#3535D9] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    {isCreatingNew ? 'Crear Nuevo Elemento' : `Editando: ${editingItem.title}`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="text-xs text-[#E5E7EB]/70 hover:text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#E5E7EB] mb-1">Nombre / Título</label>
                    <input
                      type="text"
                      required
                      value={editingItem.title}
                      onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#E5E7EB] mb-1">Categoría</label>
                    <input
                      type="text"
                      required
                      value={editingItem.category}
                      onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#E5E7EB] mb-1">
                      Precio Editable / Tarifa
                    </label>
                    <input
                      type="text"
                      required
                      value={editingItem.priceLabel}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, priceLabel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white font-mono-tabular"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#E5E7EB] mb-1">Duración / Vigencia</label>
                    <input
                      type="text"
                      required
                      value={editingItem.durationLabel}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, durationLabel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#E5E7EB] mb-1">Disponibilidad</label>
                    <select
                      value={editingItem.availability}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          availability: e.target.value as AvailabilityStatus,
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                    >
                      <option value="available">Disponible</option>
                      <option value="consultation">Bajo consulta técnica</option>
                      <option value="maintenance">En actualización</option>
                    </select>
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingItem.isDemo}
                        onChange={(e) =>
                          setEditingItem({ ...editingItem, isDemo: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#3535D9]"
                      />
                      Identificar como contenido de demostración [DEMO]
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#E5E7EB] mb-1">Descripción técnica</label>
                  <textarea
                    rows={2}
                    required
                    value={editingItem.description}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, description: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    Guardar cambios
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#080914]">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs text-[#E5E7EB]/70">
                      <span>{item.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{item.priceLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.durationLabel}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingNew(false);
                        setEditingItem(item);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#10102D] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors cursor-pointer"
                    >
                      Editar ficha / precio
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCatalogItem(item.id)}
                      aria-label={`Eliminar ${item.title}`}
                      className="p-1.5 text-red-400 hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveConfigForm} className="space-y-4 bg-[#080914] p-5 rounded-xl border border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  Número de WhatsApp (solo dígitos con código de país)
                </label>
                <input
                  type="text"
                  value={configDraft.whatsappNumber}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  Correo electrónico de soporte
                </label>
                <input
                  type="email"
                  value={configDraft.contactEmail}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, contactEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">Horario de atención</label>
                <input
                  type="text"
                  value={configDraft.businessHours}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, businessHours: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  Denominación Legal Editable
                </label>
                <input
                  type="text"
                  value={configDraft.legalEntityName}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, legalEntityName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/20 rounded-lg text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg cursor-pointer"
              >
                <Database className="w-4 h-4" />
                Guardar configuración general
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
