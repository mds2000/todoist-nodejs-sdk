import type { Project, Section } from '../index';
import { createProject, eventually, expectComplete, expectDeleted, ids, tag, todoist } from './helpers';

const { sections } = todoist;

describe('sections', () => {
  let project: Project;
  let one: Section;
  let two: Section;

  beforeAll(async () => {
    project = await createProject('sections');
    one = await sections.createSection({ name: `${tag} one`, projectId: project.id, order: 0 });
    two = await sections.createSection({ name: `${tag} two`, projectId: project.id });
  });

  it('createSection returns the section', () => {
    expectComplete(one);
    expect(one).toMatchObject({ name: `${tag} one`, projectId: project.id, isArchived: false });
  });

  it('getSectionById, getSections and getSectionsPage return them', async () => {
    expect((await sections.getSectionById(one.id)).id).toBe(one.id);
    expect(ids(await sections.getSections({ projectId: project.id })).sort()).toEqual([one.id, two.id].sort());

    const first = await sections.getSectionsPage({ projectId: project.id, limit: 1 });
    const second = await sections.getSectionsPage({ projectId: project.id, limit: 1, cursor: first.nextCursor! });
    expect(ids([...first.results, ...second.results]).sort()).toEqual([one.id, two.id].sort());
  });

  it('searchSections and searchSectionsPage find them by name', async () => {
    const found = await eventually(
      () => sections.searchSections({ query: `${tag} one`, projectId: project.id }),
      (results) => results.length > 0,
    );
    expect(ids(found)).toEqual([one.id]);
    expect((await sections.searchSectionsPage({ query: `${tag}*`, limit: 1 })).results).toHaveLength(1);
  });

  it('updateSection renames it', async () => {
    const updated = await sections.updateSection({ sectionId: two.id, name: `${tag} renamed` });
    expect(updated).toMatchObject({ id: two.id, name: `${tag} renamed` });
  });

  it('archiveSection, getArchivedSections, getArchivedSectionsPage and unarchiveSection', async () => {
    const projectId = project.id;
    for (const { id } of [one, two]) expect((await sections.archiveSection(id)).isArchived).toBe(true);
    expect(await sections.getSections({ projectId })).toEqual([]);
    expect(await sections.getArchivedSections({ projectId })).toHaveLength(2);

    const first = await sections.getArchivedSectionsPage({ projectId, limit: 1 });
    const second = await sections.getArchivedSectionsPage({ projectId, limit: 1, cursor: first.nextCursor! });
    expect(ids([...first.results, ...second.results]).sort()).toEqual([one.id, two.id].sort());

    expect((await sections.unarchiveSection(one.id)).isArchived).toBe(false);
  });

  it('deleteSection also deletes its tasks', async () => {
    const task = await todoist.tasks.createTask({ content: tag, projectId: project.id, sectionId: one.id });

    await sections.deleteSection(one.id);

    expect(ids(await sections.getSections({ projectId: project.id }))).not.toContain(one.id);
    // Todoist still returns it by its ID.
    expect((await sections.getSectionById(one.id)).isDeleted).toBe(true);
    await expectDeleted(() => todoist.tasks.getTaskById(task.id));
  });
});
