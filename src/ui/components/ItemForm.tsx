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
import { categories, isCategoryId } from '../../domain/categories';
import { mr } from '../../domain/strings.mr';
import type { CategoryId } from '../../domain/types';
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
};

export function ItemForm({ initial, onSubmit, onCancel, onDelete }: ItemFormProps) {
  const [labelMr, setLabelMr] = useState(initial?.labelMr ?? '');
  const [labelEn, setLabelEn] = useState(initial?.labelEn ?? '');
  const [categoryId, setCategoryId] = useState<CategoryId>(initial?.categoryId ?? 'use');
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
        <h2 className="text-heading font-[650]">{mr['editor.photo']}</h2>
        <PhotoPicker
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
        <h2 className="text-heading font-[650]">{mr['editor.name']}</h2>
        <TextField
          isRequired
          value={labelMr}
          onChange={setLabelMr}
          validate={(value) => (value.trim() ? null : mr['editor.name-required'])}
          className="flex flex-col gap-2"
        >
          <Label className="text-body font-[600]">{mr['editor.name-mr']}</Label>
          <Input className="min-h-14 rounded-control border border-control-border bg-surface px-4 text-body-lg" />
          <FieldError className="text-body text-danger" />
        </TextField>
        <TextField value={labelEn} onChange={setLabelEn} className="flex flex-col gap-2">
          <Label lang="en" className="text-body font-[600]">
            {mr['editor.name-en']}
          </Label>
          <Input lang="en" className="min-h-14 rounded-control border border-control-border bg-surface px-4 text-body" />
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
          <Label className="text-heading font-[650]">{mr['editor.category']}</Label>
          {categories.map((category) => {
            const Icon = iconFor(category.icon);
            return (
              <Radio
                key={category.id}
                value={category.id}
                className="flex min-h-[72px] cursor-pointer items-center gap-3 rounded-control border-2 border-control-border bg-surface px-4 data-[focus-visible]:outline data-[focus-visible]:outline-offset-[3px] data-[selected]:border-primary data-[selected]:bg-primary-soft"
              >
                <Icon aria-hidden="true" size={28} className="shrink-0 text-primary" />
                <span className="text-body-lg font-[600]">{category.labelMr}</span>
              </Radio>
            );
          })}
        </RadioGroup>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-heading font-[650]">{mr['editor.voice']}</h2>
        <VoiceRecorder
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
          {mr['editor.save']}
        </BigButton>
        <BigButton variant="secondary" onPress={onCancel}>
          {mr['editor.cancel']}
        </BigButton>
        {onDelete ? (
          <BigButton variant="danger" onPress={onDelete}>
            {mr['editor.delete']}
          </BigButton>
        ) : null}
      </div>
    </Form>
  );
}
