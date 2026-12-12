import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { t } from '../../domain/i18n';
import type { CategoryId, UiLang } from '../../domain/types';
import { useSettings, useUiLang } from '../../hooks/useSettings';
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
  const uiLang: UiLang = useUiLang();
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
      setError(t('err.storage', uiLang));
    }
  }

  async function remove() {
    if (!itemId) return;
    setConfirming(false);
    try {
      await deleteItem(itemId);
      onSaved();
    } catch {
      setError(t('err.storage', uiLang));
    }
  }

  const title = isNew ? t('else.add', uiLang) : t('inventory.edit', uiLang);

  if (!isNew && record === undefined) {
    return (
      <AppShell personName={settings.personName} announcement={title} uiLang={uiLang}>
        <div className="py-6">
          <BigButton variant="secondary" icon={ArrowLeft} onPress={onCancel}>
            {t('nav.back', uiLang)}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  if (!isNew && record === null) {
    return (
      <AppShell personName={settings.personName} announcement={t('editor.missing', uiLang)} uiLang={uiLang}>
        <div className="flex flex-col items-start gap-4 py-6">
          <p className="text-body">{t('editor.missing', uiLang)}</p>
          <BigButton variant="secondary" icon={ArrowLeft} onPress={onCancel}>
            {t('nav.back', uiLang)}
          </BigButton>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell personName={settings.personName} announcement={title} uiLang={uiLang}>
      <div className="py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onCancel}>
          {t('nav.back', uiLang)}
        </BigButton>
        <h2 className="mt-4 text-heading font-[700]">{title}</h2>
        {error ? (
          <div className="mt-4">
            <ErrorBanner message={error} nextStep={t('editor.save', uiLang)} />
          </div>
        ) : null}
        <div className="mt-6">
          <ItemForm
            key={record?.id ?? initialCategoryId ?? 'new'}
            uiLang={uiLang}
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
        title={t('editor.delete-title', uiLang)}
        body={t('editor.delete-body', uiLang)}
        confirmLabel={t('editor.delete', uiLang)}
        cancelLabel={t('editor.cancel', uiLang)}
        danger
        onConfirm={() => {
          void remove();
        }}
        onCancel={() => setConfirming(false)}
      />
    </AppShell>
  );
}
