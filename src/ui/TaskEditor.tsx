import type { ID, Task } from '../domain/types';

export default function TaskEditor(_: { taskId?: ID; initial?: Partial<Task>; onClose(): void }) {
  return <div />;
}
