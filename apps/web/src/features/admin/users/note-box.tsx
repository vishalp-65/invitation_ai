'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';

export function NoteBox({ note, busy, onSave }: { note: string | null; busy: boolean; onSave: (note: string | null) => void }) {
  const [value, setValue] = useState(note ?? '');
  const dirty = value.trim() !== (note ?? '');
  return (
    <div className="mx-5 mt-4">
      <Field label="Private note (admins only)">
        {(fid) => <Textarea id={fid} rows={2} maxLength={2000} value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. Refunded on WhatsApp, wedding moved to March" />}
      </Field>
      {dirty && (
        <div className="mt-2 flex justify-end gap-2">
          <Button size="sm" variant="quiet" onClick={() => setValue(note ?? '')}>
            Cancel
          </Button>
          <Button size="sm" variant="solid" loading={busy} onClick={() => onSave(value.trim() || null)}>
            Save note
          </Button>
        </div>
      )}
    </div>
  );
}
