import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { mr } from '../../domain/strings.mr';
import type { CategoryId } from '../../domain/types';
import { useSettings } from '../../hooks/useSettings';
import { addItem, deleteItem, getItem, updateItem } from '../../storage/items';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorBanner } from '../components/ErrorBanner';
import { ItemForm, type ItemFormValues } from '../components/ItemForm';

type ItemEditorProps = {
  itemId: string | null;
  initialCategoryId?: CategoryId | null;
  onCancel: () => void;
  onSaved: () => void;
};

export function ItemEditor({ itemId, initialCategoryId = null, onCancel, onSaved }: ItemEditorProps) {
  const settings = useSettings();
  const record = useLiveQuery(async () => {
    if (!itemId) return null;
    return (await getItem(itemId)) ?? null;
  }, [itemId]);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !itemId;

  async function save(values: ItemFormValues) {
    setError(null);
    try {
      if (record && itemId) {
        await updateItem(itemId, values);
      } else {
        await addItem(values);
      }
      onSaved();
    } catch {
      setError(mr['err.storage']);
    }
  }

  async function remove() {
    if (!itemId) return;
    setConfirming(false);
    try {
      await deleteItem(itemId);
      onSaved();
    } catch {
      setError(mr['err.storage']);
    }
  }

  const title = isNew ? mr['else.add'] : mr['inventory.edit'];

  if (!isNew && record === undefined) {
    return (
      <AppShell personName={settings.personName} announcement={title}>
        <div className="py-6">
          <BigButton variant="secondary" icon={ArrowLeft} onPress={onCancel}>
            {mr['nav.back']}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  if (!isNew && record === null) {
    return (
      <AppShell personName={settings.personName} announcement={mr['editor.missing']}>
        <div className="flex flex-col items-start gap-4 py-6">
          <p className="text-body">{mr['editor.missing']}</p>
          <BigButton variant="secondary" icon={ArrowLeft} onPress={onCancel}>
            {mr['nav.back']}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell personName={settings.personName} announcement={title}>
      <div className="py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onCancel}>
          {mr['nav.back']}
        </BigButton>
        <h2 className="mt-4 text-heading font-[700]">{title}</h2>
        {error ? (
          <div className="mt-4">
            <ErrorBanner message={error} nextStep={mr['editor.save']} english="Could not save. Try again." />
          </div>
        ) : null}
        <div className="mt-6">
          <ItemForm
            key={record?.id ?? initialCategoryId ?? 'new'}
            initial={
              record
                ? {
                    labelMr: record.labelMr,
                    labelEn: record.labelEn ?? '',
                    categoryId: record.categoryId,
                    photo: record.photo,
                    seedPhotoUrl: record.seedPhotoUrl,
                    recording: record.recording,
                    recordingMime: record.recordingMime,
                  }
                : {
                    labelMr: '',
                    labelEn: '',
                    categoryId: initialCategoryId ?? 'needs',
                  }
            }
            onSubmit={(values) => {
              void save(values);
            }}
            onCancel={onCancel}
            onDelete={record ? () => setConfirming(true) : undefined}
          />
        </div>
      </div>
      <ConfirmDialog
        isOpen={confirming}
        title={mr['editor.delete-title']}
        body={mr['editor.delete-body']}
        confirmLabel={mr['editor.delete']}
        cancelLabel={mr['editor.cancel']}
        danger
        onConfirm={() => {
          void remove();
        }}
        onCancel={() => setConfirming(false)}
      />
    </AppShell>
  );
}
