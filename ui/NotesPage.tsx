import { api, toast, useErxes, useTopBarBranch, useWords } from '@erxes/hosted/ui';
import { IconNotes, IconTrash } from '@tabler/icons-react';
import { Button } from 'erxes-ui/components/button';
import { Empty } from 'erxes-ui/components/empty';
import { Input } from 'erxes-ui/components/input';
import { Select } from 'erxes-ui/components/select';
import { Skeleton } from 'erxes-ui/components/skeleton';
import { type SubmitEvent, useCallback, useEffect, useState } from 'react';
import { words } from './words';

interface Customer {
  id: string;
  name: string;
}

interface Note {
  id: number;
  customer: string | null;
  text: string;
  createdAt: string;
}

const NewNote = ({ branchId, onAdded }: { branchId: string | undefined; onAdded: () => void }) => {
  const t = useWords(words);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<Customer[]>('/customers').then(setCustomers, () => toast.error(t.failed));
  }, [t]);

  const add = async (event: SubmitEvent) => {
    event.preventDefault();
    setSaving(true);

    try {
      await api.post('/notes', { customerId, text, branchId });
      setText('');
      onAdded();
    } catch {
      toast.error(t.failed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void add(event)} className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Select
        value={customerId}
        onValueChange={setCustomerId}
      >
        <Select.Trigger className="sm:w-56" aria-label={t.contact}>
          <Select.Value placeholder={t.contact} />
        </Select.Trigger>
        <Select.Content>
          {customers.map(({ id, name }) => (
            <Select.Item key={id} value={id}>
              {name}
            </Select.Item>
          ))}
        </Select.Content>
      </Select>
      <Input value={text} onChange={(event) => setText(event.target.value)} aria-label={t.note} placeholder={t.note} className="flex-1" />
      <Button type="submit" size="lg" disabled={saving || !customerId || !text.trim()}>
        {t.add}
      </Button>
    </form>
  );
};

export const NotesPage = () => {
  const t = useWords(words);
  const { language } = useErxes();
  const branchIds = useTopBarBranch();
  const [notes, setNotes] = useState<Note[] | null>(null);

  const load = useCallback(() => {
    api.get<Note[]>(branchIds ? `/notes?branches=${branchIds.join(',')}` : '/notes').then(setNotes, () => toast.error(t.failed));
  }, [t, branchIds]);

  useEffect(load, [load]);

  const remove = (id: number) => api.delete(`/notes/${id}`).then(load, () => toast.error(t.failed));

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <NewNote branchId={branchIds?.[0]} onAdded={load} />
      {!notes && <Skeleton className="h-24 w-full" />}
      {notes?.length === 0 && (
        <Empty>
          <Empty.Header>
            <Empty.Media variant="icon">
              <IconNotes />
            </Empty.Media>
            <Empty.Title>{t.none}</Empty.Title>
          </Empty.Header>
        </Empty>
      )}
      {notes && notes.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {notes.map((note) => (
            <li key={note.id} className="flex items-start gap-3 p-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium">
                  {note.customer}
                  <time className="text-xs font-normal text-muted-foreground">{new Date(note.createdAt).toLocaleString(language)}</time>
                </p>
                <p className="text-sm break-words">{note.text}</p>
              </div>
              <Button variant="ghost" tone="muted" size="icon" aria-label={t.remove} onClick={() => void remove(note.id)}>
                <IconTrash />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
};
