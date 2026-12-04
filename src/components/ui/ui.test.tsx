import * as React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import {
  Badge,
  Button,
  Card,
  CardTitle,
  Dialog,
  EmptyState,
  Input,
  Progress,
  Select,
  Skeleton,
  ToastProvider,
  useToast,
} from './index';

afterEach(() => {
  cleanup();
});

function ToastHarness() {
  const { addToast } = useToast();
  return (
    <Button
      onClick={() =>
        addToast({ title: 'Enregistré', description: 'Action réussie', variant: 'success' })
      }
    >
      Déclencher toast
    </Button>
  );
}

describe('Vitality Core base UI components', () => {
  it('renders Button with loading and disabled states', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Sauvegarder
      </Button>
    );
    const btn = screen.getByRole('button', { name: 'Sauvegarder' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('links Input label and displays error state accessibly', () => {
    render(<Input label="Poids" error="Valeur invalide" />);
    const input = screen.getByLabelText('Poids');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Valeur invalide');
  });

  it('renders Select with options and handles change', () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Repas"
        value="lunch"
        onChange={onChange}
        options={[
          { value: 'breakfast', label: 'Petit-déjeuner' },
          { value: 'lunch', label: 'Déjeuner' },
        ]}
      />
    );
    const select = screen.getByLabelText('Repas') as HTMLSelectElement;
    expect(select.value).toBe('lunch');
    fireEvent.change(select, { target: { value: 'breakfast' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('clamps Progress between 0 and 100 with proper ARIA attributes', () => {
    render(<Progress value={300} max={200} label="Quota" />);
    const bar = screen.getByRole('progressbar', { name: 'Quota' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });

  it('opens Dialog and closes on Escape key', () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Nouveau repas" description="Description test">
        <p>Contenu modal</p>
      </Dialog>
    );
    expect(screen.getByRole('dialog', { name: 'Nouveau repas' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('preserves Input focus inside Dialog when parent re-renders on every keystroke with inline onClose', () => {
    function StatefulDialogHarness() {
      const [open, setOpen] = React.useState(true);
      const [value, setValue] = React.useState('');
      return (
        <Dialog open={open} onClose={() => setOpen(false)} title="Nouveau parcours">
          <Input
            label="Titre du parcours"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Dialog>
      );
    }

    render(<StatefulDialogHarness />);
    const input = screen.getByLabelText('Titre du parcours') as HTMLInputElement;
    input.focus();
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'R' } });
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'Reprise' } });
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('Reprise');
  });

  it('shows and dismisses Toast notifications', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Déclencher toast' }));
    expect(screen.getByRole('status')).toHaveTextContent('Enregistré');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders Card, Badge, EmptyState and Skeleton', () => {
    const { container } = render(
      <Card>
        <CardTitle>Titre carte</CardTitle>
        <Badge dot>Actif</Badge>
        <EmptyState title="Aucune donnée" description="Ajoutez votre première entrée." />
        <Skeleton className="h-4 w-20" />
      </Card>
    );
    expect(screen.getByText('Titre carte')).toBeInTheDocument();
    expect(screen.getByText('Actif')).toBeInTheDocument();
    expect(screen.getByText('Aucune donnée')).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });
});
