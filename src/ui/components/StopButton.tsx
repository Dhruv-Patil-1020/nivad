import { Square } from 'lucide-react';
import { mr } from '../../domain/strings.mr';
import { BigButton } from './BigButton';

type StopButtonProps = {
  onPress: () => void;
  size?: 'person' | 'caregiver';
};

export function StopButton({ onPress, size = 'person' }: StopButtonProps) {
  return (
    <BigButton variant="danger" size={size} icon={Square} className="run-action bed-stop" onPress={onPress}>
      {mr.stop}
    </BigButton>
  );
}
