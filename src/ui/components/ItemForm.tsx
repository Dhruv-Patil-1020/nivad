import { useState } from 'react';
import {
  FieldError,
  Form,
  Input,
  Label,
  Radio,
  RadioGroup,
  TextField,
} from 'react-aria-components';
import { isCategoryId, itemCategories } from '../../domain/categories';
import { t } from '../../domain/i18n';
import type { CategoryId, UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
import { iconFor } from '../icons';
import { BigButton } from './BigButton';
import { PhotoPicker } from './PhotoPicker';
import { VoiceRecorder } from './VoiceRecorder';

export type ItemFormValues = {
  labelMr: string;
  labelEn: string;
  categoryId: CategoryId;
  photo?: Blob;
  recording?: Blob;
  recordingMime?: string;
};

export type ItemFormInitial = Partial<ItemFormValues> & {
  seedPhotoUrl?: string;
};

type ItemFormProps = {
  initial?: ItemFormInitial;
  onSubmit: (values: ItemFormValues) => void;
  onCancel: () => void;
  onDelete?: () => void;
  uiLang?: UiLang;
};

export function ItemForm({ initial, onSubmit, onCancel, onDelete, uiLang }: ItemFormProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const [labelMr, setLabelMr] = useState(initial?.labelMr ?? '');
  const [labelEn, setLabelEn] = useState(initial?.labelEn ?? '');
  const [categoryId, setCategoryId] = useState<CategoryId>(
    initial?.categoryId && itemCategories.some((category) => category.id === initial.categoryId)
      ? initial.categoryId
      : 'needs',
  );
  const [photo, setPhoto] = useState<Blob | undefined>(initial?.photo);
  const [recording, setRecording] = useState<Blob | undefined>(initial?.recording);
  const [recordingMime, setRecordingMime] = useState(initial?.recordingMime);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <Form
      validationBehavior="aria"
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        const label = labelMr.trim();
        if (!label) return;
        onSubmit({
          labelMr: label,
          labelEn: labelEn.trim(),
          categoryId,
          photo,
          recording,
          recordingMime,
        });
      }}
    >
      <section className="flex flex-col gap-3">
        <h2 className="text-heading">{t('editor.photo', lang)}</h2>
        <PhotoPicker
          uiLang={lang}
          photo={photo}
          seedPhotoUrl={initial?.seedPhotoUrl}
          onPhoto={(next) => {
            setPhotoError(null);
            setPhoto(next);
          }}
          onError={setPhotoError}
          onPending={setPending}
        />
        {photoError ? (
          <p role="alert" className="text-body text-danger">
            {photoError}
          </p>
        ) : null}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-heading">{t('editor.name', lang)}</h2>
        <TextField
          isRequired
          value={labelMr}
          onChange={setLabelMr}
          validate={(value) => (value.trim() ? null : t('editor.name-required', lang))}
          className="flex flex-col gap-2"
        >
          <Label className="text-body-lg font-[700]">{t('editor.name-mr', lang)}</Label>
          <Input className="field-input" />
          <FieldError className="text-body text-danger" />
        </TextField>
        <TextField value={labelEn} onChange={setLabelEn} className="flex flex-col gap-2">
          <Label lang="en" className="text-body-lg font-[700]">
            {t('editor.name-en', lang)}
          </Label>
          <Input lang="en" className="field-input" />
        </TextField>
      </section>

      <section className="flex flex-col gap-3">
        <RadioGroup
          value={categoryId}
          onChange={(value) => {
            if (isCategoryId(value)) setCategoryId(value);
          }}
          className="flex flex-col gap-3"
        >
          <Label className="text-heading">{t('editor.category', lang)}</Label>
          {itemCategories.map((category) => {
            const Icon = iconFor(category.icon);
            return (
              <Radio key={category.id} value={category.id} className="option-radio">
                <Icon aria-hidden="true" absoluteStrokeWidth size={28} strokeWidth={2} className="shrink-0 text-primary" />
                <span className="text-body-lg font-[700]">{lang === 'en' ? category.labelEn : category.labelMr}</span>
              </Radio>
            );
          })}
        </RadioGroup>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-heading">{t('editor.voice', lang)}</h2>
        <VoiceRecorder
          uiLang={lang}
          recording={recording}
          recordingMime={recordingMime}
          onChange={(next) => {
            setRecording(next?.blob);
            setRecordingMime(next?.mime);
          }}
        />
      </section>

      <div className="flex flex-wrap gap-3 pb-8">
        <BigButton type="submit" isDisabled={pending}>
          {t('editor.save', lang)}
        </BigButton>
        <BigButton variant="secondary" onPress={onCancel}>
          {t('editor.cancel', lang)}
        </BigButton>
        {onDelete ? (
          <BigButton variant="secondary" onPress={onDelete}>
            {t('editor.delete', lang)}
          </BigButton>
        ) : null}
      </div>
    </Form>
  );
}
