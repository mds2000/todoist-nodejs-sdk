import { TodoistError, type CreatedTaskNode, type SyncCommandArgs, type SyncDue, type TaskTreeNode } from './types';

/**
 * Tasks in each request. `/sync` takes 100 commands, but creating that many tasks can take longer than the 15 seconds that
 * Todoist gives to a request.
 */
export const TASKS_PER_REQUEST = 50;

/** A task of the tree, with the entry of its parent and the part of the result that belongs to it. */
export interface TaskEntry {
  task: TaskTreeNode;
  tempId: string;
  /** 0 for the tasks at the top. */
  level: number;
  parent?: TaskEntry;
  result: CreatedTaskNode;
}

/** Lists every task of the tree, one level after another. Subtasks of the same parent keep their order. */
export const flattenTaskTree = (tasks: readonly TaskTreeNode[]): TaskEntry[] => {
  const entries: TaskEntry[] = [];
  const add = (task: TaskTreeNode, parent?: TaskEntry): void => {
    const result: CreatedTaskNode = { id: null, content: task?.content, subtasks: [] };
    parent?.result.subtasks.push(result);
    entries.push({ task, tempId: `task-${entries.length}`, level: parent ? parent.level + 1 : 0, parent, result });
  };
  for (const task of tasks) add(task);
  // The list grows while it is read: the subtasks of each task go to the end.
  for (const entry of entries) {
    for (const subtask of entry.task?.subtasks ?? []) add(subtask, entry);
  }
  return entries;
};

export const validateTaskTree = (entries: readonly TaskEntry[], method: string): void => {
  if (entries.length === 0) {
    throw new TodoistError(`tasks is required to ${method}`);
  }
  for (const { task } of entries) {
    if (!task?.content) {
      throw new TodoistError(`content is required in every task to ${method}`);
    }
    if ([task.dueString, task.dueDate, task.dueDatetime].filter((due) => due !== undefined).length > 1) {
      throw new TodoistError(`Only one of dueString, dueDate or dueDatetime is allowed in each task to ${method}`);
    }
    if ((task.duration === undefined) !== (task.durationUnit === undefined)) {
      throw new TodoistError(`duration and durationUnit must be set together in each task to ${method}`);
    }
  }
};

/** `/sync` only takes UTC for a time that is not floating. Todoist then uses the timezone of the user. */
const toFixedDue = (dateTime: string): SyncDue => {
  const time = /(Z|[+-]\d{2}:?\d{2})$/i.test(dateTime) ? Date.parse(dateTime) : NaN;
  if (Number.isNaN(time)) return { date: dateTime };
  return { date: new Date(time).toISOString().replace(/\.\d+Z$/, 'Z') };
};

const toDue = ({ dueString, dueDate, dueDatetime, dueLang }: TaskTreeNode): SyncDue | undefined => {
  if (dueString !== undefined) return { string: dueString, lang: dueLang };
  if (dueDatetime !== undefined) return toFixedDue(dueDatetime);
  return dueDate === undefined ? undefined : { date: dueDate };
};

/** Fields of a task as arguments of `item_add`. `undefined` ones are omitted when the command is serialized. */
export const toItemAddArgs = (task: TaskTreeNode): SyncCommandArgs['item_add'] => ({
  content: task.content,
  description: task.description,
  labels: task.labels,
  priority: task.priority,
  due: toDue(task),
  deadline: task.deadlineDate === undefined ? undefined : { date: task.deadlineDate },
  responsibleUid: task.assigneeId,
  duration:
    task.duration === undefined || task.durationUnit === undefined
      ? undefined
      : { amount: task.duration, unit: task.durationUnit },
  // As `createTask` does.
  autoParseLabels: true,
});
