import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { de } from '../i18n/de';
import {
  BottomSheet,
  Button,
  Checkbox,
  Dialog,
  EmptyState,
  ProgressBar,
  Select,
  Switch,
  Tabs,
  TextArea,
  TextField,
  ToastProvider,
  useToast,
} from './index';

describe('Button', () => {
  it('defaults to type="button" and forwards clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Speichern</Button>);

    const button = screen.getByRole('button', { name: 'Speichern' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('NF-A11Y-04: has the 44 px minimum height class', () => {
    render(<Button variant="danger">Löschen</Button>);
    expect(screen.getByRole('button')).toHaveClass('min-h-11');
  });
});

describe('form controls', () => {
  it('NF-A11Y-03: label, hint and error are linked to the input', () => {
    render(<TextField label="Name" hint="Pflichtfeld" error="Bitte einen Namen eingeben." />);

    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveAccessibleDescription('Pflichtfeld Bitte einen Namen eingeben.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('a valid field has no aria-invalid and no description', () => {
    render(<TextArea label="Notiz" />);

    const textarea = screen.getByRole('textbox', { name: 'Notiz' });
    expect(textarea).not.toHaveAttribute('aria-invalid');
    expect(textarea).not.toHaveAttribute('aria-describedby');
  });

  it('select and checkbox are reachable by their labels', async () => {
    render(
      <>
        <Select label="Deck" defaultValue="a">
          <option value="a">A</option>
          <option value="b">B</option>
        </Select>
        <Checkbox label="Mit Lernfortschritt" />
      </>,
    );

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Deck' }), 'b');
    expect(screen.getByRole('combobox', { name: 'Deck' })).toHaveValue('b');
    await userEvent.click(screen.getByText('Mit Lernfortschritt'));
    expect(screen.getByRole('checkbox', { name: 'Mit Lernfortschritt' })).toBeChecked();
  });

  it('switch toggles via keyboard', async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return <Switch label="Fuzz" checked={on} onCheckedChange={setOn} />;
    }
    render(<Harness />);

    const toggle = screen.getByRole('switch', { name: 'Fuzz' });
    toggle.focus();
    await userEvent.keyboard(' ');
    expect(toggle).toBeChecked();
  });
});

describe('Dialog', () => {
  function Harness({ sheet = false }: { sheet?: boolean }) {
    const [open, setOpen] = useState(false);
    const Component = sheet ? BottomSheet : Dialog;
    return (
      <>
        <Button
          onClick={() => {
            setOpen(true);
          }}
        >
          Öffnen
        </Button>
        <Component
          open={open}
          onOpenChange={setOpen}
          title="Deck löschen?"
          description="Das kann nicht rückgängig gemacht werden."
          footer={
            <Button
              onClick={() => {
                setOpen(false);
              }}
            >
              Abbrechen
            </Button>
          }
        />
      </>
    );
  }

  it('NF-A11Y-02: opens with an accessible name, keeps focus inside and closes on Escape', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Öffnen' });

    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Deck löschen?' });
    expect(dialog).toHaveAccessibleDescription('Das kann nicht rückgängig gemacht werden.');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Focus restoration to the opener is verified in a real browser (tests/e2e/accessibility.spec.ts);
    // jsdom does not replay Radix's deferred focus return reliably.
  });

  it('bottom sheet closes via its close button', async () => {
    render(<Harness sheet />);

    await userEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    await userEvent.click(screen.getByRole('button', { name: de.ui.close }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Toast', () => {
  function Trigger() {
    const toast = useToast();
    return (
      <Button
        onClick={() => {
          toast.show({ message: 'Gespeichert.', tone: 'success' });
        }}
      >
        Speichern
      </Button>
    );
  }

  it('shows a message that can be closed', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText('Gespeichert.')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: de.ui.close }));
    expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument();
  });

  it('useToast outside the provider fails loudly', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Trigger />)).toThrow(/ToastProvider/);
  });
});

describe('Tabs, ProgressBar, EmptyState', () => {
  it('NF-A11Y-02: tabs switch with arrow keys', async () => {
    render(
      <Tabs
        label="Ansicht"
        items={[
          { value: 'a', label: 'Vorderseite', content: <p>Inhalt A</p> },
          { value: 'b', label: 'Rückseite', content: <p>Inhalt B</p> },
        ]}
      />,
    );

    screen.getByRole('tab', { name: 'Vorderseite' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Rückseite' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Inhalt B')).toBeVisible();
  });

  it('progress bar exposes clamped values', () => {
    render(<ProgressBar label="Tagesziel" value={50} max={40} valueText="40 / 40" />);

    const bar = screen.getByRole('progressbar', { name: 'Tagesziel' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar).toHaveAttribute('aria-valuetext', '40 / 40');
  });

  it('empty state explains and offers an action', () => {
    render(
      <EmptyState
        title="Noch keine Decks"
        description="Lege dein erstes Deck an."
        action={<Button>Erstes Deck anlegen</Button>}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Noch keine Decks' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Erstes Deck anlegen' })).toBeVisible();
  });
});
