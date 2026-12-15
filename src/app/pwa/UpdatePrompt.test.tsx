import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { de } from '../../shared/i18n/de';
import { UpdatePrompt } from './UpdatePrompt';

describe('NF-OFF-03: UpdatePrompt', () => {
  it('renders nothing without a waiting update', () => {
    render(<UpdatePrompt visible={false} onUpdate={vi.fn()} onDismiss={vi.fn()} />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('lets the user update now or later, never on its own', async () => {
    const onUpdate = vi.fn();
    const onDismiss = vi.fn();
    render(<UpdatePrompt visible onUpdate={onUpdate} onDismiss={onDismiss} />);

    expect(screen.getByRole('status')).toHaveTextContent(de.update.available);
    expect(onUpdate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: de.update.later }));
    expect(onDismiss).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: de.update.reload }));
    expect(onUpdate).toHaveBeenCalledOnce();
  });
});
