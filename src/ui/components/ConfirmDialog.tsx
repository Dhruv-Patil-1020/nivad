import { Dialog, Heading, Modal } from 'react-aria-components';
import { BigButton } from './BigButton';

type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  isOpen,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      isOpen={isOpen}
      isDismissable
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <Dialog className="w-full max-w-md rounded-stage border border-line bg-surface p-6 text-ink outline-none">
        <Heading slot="title" className="text-heading font-[650]">
          {title}
        </Heading>
        {body ? <p className="mt-3 text-body">{body}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <BigButton variant="secondary" size="caregiver-sm" onPress={onCancel}>
            {cancelLabel}
          </BigButton>
          <BigButton variant={danger ? 'danger' : 'primary'} size="caregiver-sm" onPress={onConfirm}>
            {confirmLabel}
          </BigButton>
        </div>
      </Dialog>
    </Modal>
  );
}
