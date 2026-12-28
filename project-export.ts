import type { Comment, ExportedProject, ExportedTask, Project, Section, SyncComment, Task } from './types';

/** Returns a sorted copy, oldest first. */
export const sortByDate = <T extends Comment>(comments: readonly T[]): T[] => {
  const time = ({ postedAt }: T) => (postedAt ? Date.parse(postedAt) : 0);
  return [...comments].sort((a, b) => time(a) - time(b));
};

/** Comments by the ID of their task or project, oldest first. */
export const groupComments = (comments: readonly SyncComment[]): Map<string, SyncComment[]> => {
  const groups = new Map<string, SyncComment[]>();
  for (const comment of sortByDate(comments)) {
    const parentId = comment.taskId ?? comment.projectId;
    if (!parentId) continue;
    const group = groups.get(parentId);
    if (group) group.push(comment);
    else groups.set(parentId, [comment]);
  }
  return groups;
};

/** Puts each task under its parent, and the ones at the top in their section. Lists keep the order of the API. */
export const buildProjectExport = (
  project: Project,
  sections: readonly Section[],
  tasks: readonly Task[],
  comments?: Map<string, SyncComment[]>,
): ExportedProject => {
  const withComments = (id: string) => (comments ? { comments: comments.get(id) ?? [] } : {});
  const exportedTasks = new Map<string, ExportedTask>(
    tasks.map((task) => [task.id, { ...task, subtasks: [], ...withComments(task.id) }]),
  );
  const exportedSections = new Map(
    sections.map((section) => [section.id, { ...section, tasks: [] as ExportedTask[] }]),
  );

  const top: ExportedTask[] = [];
  for (const task of exportedTasks.values()) {
    // The lists are read at different times. A task whose parent or section is missing goes one place up, so that no
    // task is lost.
    const parent = task.parentId === null ? undefined : exportedTasks.get(task.parentId);
    const section = task.sectionId === null ? undefined : exportedSections.get(task.sectionId);
    (parent?.subtasks ?? section?.tasks ?? top).push(task);
  }
  return { project, sections: [...exportedSections.values()], tasks: top, ...withComments(project.id) };
};
