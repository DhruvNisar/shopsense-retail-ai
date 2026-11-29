import { getProductStatus } from '../../shared/triage';
import type { Product, ProductInput, ShopSettings, UiLanguage } from '../../shared/types';
import type { UiDictionary } from '../lib/i18n';
import { ConfirmDialog } from './ConfirmDialog';
import { ProductDetailModal } from './ProductDetailModal';
import { ProductModal } from './ProductModal';

export type ConfirmModalState =
  | { kind: 'delete'; product: Product }
  | { kind: 'resetDemo' }
  | { kind: 'clearFresh' }
  | null;

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

interface AppModalsProps {
  t: UiDictionary;
  settings: ShopSettings;
  uiLang: UiLanguage;
  productModalOpen: boolean;
  editingProduct: Product | null;
  viewingProduct: Product | null;
  confirmState: ConfirmModalState;
  confirmBusy: boolean;
  toasts: ToastItem[];
  onCloseProductModal: () => void;
  onSaveProduct: (input: ProductInput, existingId?: string) => Promise<void>;
  onCloseViewingProduct: () => void;
  onEditViewingProduct: (product: Product) => void;
  onPromoteProduct: (productId: string) => void;
  onCancelConfirm: () => void;
  onConfirmAction: () => Promise<void>;
}

/**
 * Renders shared CRUD modals, confirmation dialogs, and ARIA live toast notifications.
 */
export function AppModals({
  t,
  settings,
  uiLang,
  productModalOpen,
  editingProduct,
  viewingProduct,
  confirmState,
  confirmBusy,
  toasts,
  onCloseProductModal,
  onSaveProduct,
  onCloseViewingProduct,
  onEditViewingProduct,
  onPromoteProduct,
  onCancelConfirm,
  onConfirmAction,
}: AppModalsProps) {
  return (
    <>
      <ProductModal
        isOpen={productModalOpen}
        editingProduct={editingProduct}
        settings={settings}
        uiLang={uiLang}
        onClose={onCloseProductModal}
        onSave={onSaveProduct}
      />

      <ProductDetailModal
        product={viewingProduct}
        status={viewingProduct ? getProductStatus(viewingProduct, settings) : null}
        settings={settings}
        uiLang={uiLang}
        onClose={onCloseViewingProduct}
        onEdit={onEditViewingProduct}
        onPromote={onPromoteProduct}
      />

      <ConfirmDialog
        isOpen={confirmState !== null}
        danger
        busy={confirmBusy}
        title={
          confirmState?.kind === 'delete'
            ? `${t.modals.deleteTitlePrefix} ${confirmState.product.name}?`
            : confirmState?.kind === 'resetDemo'
              ? t.modals.resetTitle
              : t.modals.clearTitle
        }
        description={
          confirmState?.kind === 'delete'
            ? `${confirmState.product.name} (${confirmState.product.quantity} ${t.common.units})`
            : confirmState?.kind === 'resetDemo'
              ? t.modals.resetDesc
              : t.modals.clearDesc
        }
        confirmLabel={
          confirmState?.kind === 'delete'
            ? t.modals.deleteBtn
            : confirmState?.kind === 'resetDemo'
              ? t.modals.resetBtn
              : t.modals.clearBtn
        }
        cancelLabel={t.modals.keepItBtn}
        onCancel={onCancelConfirm}
        onConfirm={() => void onConfirmAction()}
      />

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.message}
          </div>
        ))}
      </div>
    </>
  );
}
