import { Square } from 'lucide-react';
import { mr } from '../../domain/strings.mr';
import { BigButton } from './BigButton';

type StopButtonProps = {
  onPress: () => void;
};

export function StopButton({ onPress }: StopButtonProps) {
  return (
    <BigButton variant="danger" size="person" icon={Square} className="run-action" onPress={onPress}>
      {mr.stop}
    </BigButton>
  );
}
