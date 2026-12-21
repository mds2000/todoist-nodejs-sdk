import { CreateReminderRequest, Reminder, Todoist, TodoistError } from '../index';
import { API, calledUrl, errorResponse, noContentResponse, okResponse, rawReminder } from './helpers';

const expectedReminder: Reminder = {
  id: '6XGgmFQrx44wfGHr',
  taskId: '6XGgmFVcrG5RRjVr',
  notifyUid: '1234567',
  type: 'relative',
  minuteOffset: 30,
  due: null,
  isUrgent: false,
  isDeleted: false,
};

const rawAbsoluteReminder = () =>
  rawReminder({
    type: 'absolute',
    minute_offset: null,
    due: {
      date: '2025-02-12T09:00:00',
      timezone: 'Europe/Madrid',
      is_recurring: false,
      string: '12 Feb 9:00',
      lang: 'en',
    },
  });

const expectedAbsoluteReminder: Reminder = {
  ...expectedReminder,
  type: 'absolute',
  minuteOffset: null,
  due: {
    date: '2025-02-12T09:00:00',
    timezone: 'Europe/Madrid',
    isRecurring: false,
    string: '12 Feb 9:00',
    lang: 'en',
  },
};

describe('Todoist Reminders', () => {
  let todoist: Todoist;
  let mockFetch: jest.Mock;

  const sentBody = () => JSON.parse(mockFetch.mock.calls[0][1].body);

  beforeEach(() => {
    todoist = new Todoist({ apiKey: 'test-api-key' });
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getRemindersPage', () => {
    it('sends snake_case params and returns a mapped page', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [rawReminder(), rawAbsoluteReminder()], next_cursor: 'n.c' }));
      const page = await todoist.reminders.getRemindersPage({ taskId: 't1', cursor: 'a.b', limit: 20 });
      const url = calledUrl(mockFetch);
      expect(url.origin + url.pathname).toBe(`${API}reminders`);
      expect(Object.fromEntries(url.searchParams)).toEqual({ task_id: 't1', cursor: 'a.b', limit: '20' });
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
      expect(page).toEqual({ results: [expectedReminder, expectedAbsoluteReminder], nextCursor: 'n.c' });
    });

    it('sends no params by default', async () => {
      mockFetch.mockResolvedValue(okResponse({ results: [], next_cursor: null }));
      await expect(todoist.reminders.getRemindersPage()).resolves.toEqual({ results: [], nextCursor: null });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}reminders`);
    });
  });

  describe('getReminders', () => {
    it('walks every page keeping taskId', async () => {
      mockFetch
        .mockResolvedValueOnce(okResponse({ results: [rawReminder({ id: '1' })], next_cursor: 'c2.x' }))
        .mockResolvedValueOnce(okResponse({ results: [rawReminder({ id: '2' })], next_cursor: null }));
      const reminders = await todoist.reminders.getReminders({ taskId: 't1' });
      expect(reminders.map((r) => r.id)).toEqual(['1', '2']);
      expect(Object.fromEntries(calledUrl(mockFetch, 1).searchParams)).toEqual({
        task_id: 't1',
        cursor: 'c2.x',
        limit: '200',
      });
    });

    it('respects limit as a maximum', async () => {
      mockFetch.mockResolvedValueOnce(
        okResponse({ results: [rawReminder({ id: '1' }), rawReminder({ id: '2' })], next_cursor: 'c.x' }),
      );
      await expect(todoist.reminders.getReminders({ limit: 1 })).resolves.toHaveLength(1);
      expect(calledUrl(mockFetch).searchParams.get('limit')).toBe('1');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('getReminderById', () => {
    it('returns the mapped reminder', async () => {
      mockFetch.mockResolvedValue(okResponse(rawReminder({ minute_offset: 0, is_urgent: true })));
      await expect(todoist.reminders.getReminderById('r1')).resolves.toEqual({
        ...expectedReminder,
        minuteOffset: 0,
        isUrgent: true,
      });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}reminders/r1`);
      expect(mockFetch.mock.calls[0][1].method).toBe('GET');
    });

    it('requires reminderId', async () => {
      await expect(todoist.reminders.getReminderById('')).rejects.toThrow(
        new TodoistError('reminderId is required to getReminderById'),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('createReminder', () => {
    it('creates a relative reminder, sending minuteOffset 0 and omitting undefined fields', async () => {
      mockFetch.mockResolvedValue(okResponse(rawReminder({ minute_offset: 0 })));
      const reminder = await todoist.reminders.createReminder({ type: 'relative', taskId: 't1', minuteOffset: 0 });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}reminders`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(sentBody()).toEqual({ task_id: 't1', reminder_type: 'relative', minute_offset: 0 });
      expect(reminder).toEqual({ ...expectedReminder, minuteOffset: 0 });
    });

    it('creates an absolute reminder with every field in snake_case, including the keys of due', async () => {
      mockFetch.mockResolvedValue(okResponse(rawAbsoluteReminder()));
      const reminder = await todoist.reminders.createReminder({
        type: 'absolute',
        taskId: 't1',
        due: { date: '2025-02-12T09:00:00', lang: 'en', timezone: 'Europe/Madrid', isRecurring: false },
        service: 'push',
        isUrgent: false,
        notifyUid: 'u1',
      });
      expect(sentBody()).toEqual({
        task_id: 't1',
        reminder_type: 'absolute',
        due: { date: '2025-02-12T09:00:00', lang: 'en', timezone: 'Europe/Madrid', is_recurring: false },
        service: 'push',
        is_urgent: false,
        notify_uid: 'u1',
      });
      expect(reminder).toEqual(expectedAbsoluteReminder);
    });

    it('accepts a natural-language due', async () => {
      mockFetch.mockResolvedValue(okResponse(rawAbsoluteReminder()));
      await todoist.reminders.createReminder({ type: 'absolute', taskId: 't1', due: { string: 'tomorrow at 9am' } });
      expect(sentBody().due).toEqual({ string: 'tomorrow at 9am' });
    });

    it.each([
      [{ type: 'relative', taskId: '', minuteOffset: 5 }, 'taskId is required to createReminder'],
      [{ taskId: 't1', minuteOffset: 5 }, 'type is required to createReminder'],
      [{ type: 'relative', taskId: 't1' }, 'minuteOffset is required to createReminder'],
      [{ type: 'relative', taskId: 't1', minuteOffset: null }, 'minuteOffset is required to createReminder'],
      [{ type: 'absolute', taskId: 't1' }, 'due is required to createReminder'],
      [{ type: 'absolute', taskId: 't1', due: {} }, 'due.date or due.string is required to createReminder'],
    ])('validates %j', async (request, message) => {
      await expect(todoist.reminders.createReminder(request as CreateReminderRequest)).rejects.toThrow(
        new TodoistError(message),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('rejects mixed or incomplete requests at compile time', () => {
      // @ts-expect-error `due` belongs to absolute reminders
      const mixed: CreateReminderRequest = {
        type: 'relative',
        taskId: 't1',
        minuteOffset: 5,
        due: { string: 'today' },
      };
      // @ts-expect-error absolute reminders need `due`
      const incomplete: CreateReminderRequest = { type: 'absolute', taskId: 't1' };
      expect([mixed, incomplete]).toHaveLength(2);
    });

    it('exposes the status and tag when the plan does not allow the reminder', async () => {
      mockFetch.mockResolvedValue(errorResponse(403, { error: 'Premium only', error_tag: 'PREMIUM_ONLY' }));
      await expect(
        todoist.reminders.createReminder({ type: 'relative', taskId: 't1', minuteOffset: 30 }),
      ).rejects.toMatchObject({ status: 403, errorTag: 'PREMIUM_ONLY' });
    });
  });

  describe('updateReminder', () => {
    it('sends 0 and false, and omits undefined fields', async () => {
      mockFetch.mockResolvedValue(okResponse(rawReminder({ minute_offset: 0 })));
      const reminder = await todoist.reminders.updateReminder({ reminderId: 'r1', minuteOffset: 0, isUrgent: false });
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}reminders/r1`);
      expect(mockFetch.mock.calls[0][1].method).toBe('POST');
      expect(sentBody()).toEqual({ minute_offset: 0, is_urgent: false });
      expect(reminder).toEqual({ ...expectedReminder, minuteOffset: 0 });
    });

    it('sends due, service and notifyUid in snake_case', async () => {
      mockFetch.mockResolvedValue(okResponse(rawAbsoluteReminder()));
      const reminder = await todoist.reminders.updateReminder({
        reminderId: 'r1',
        due: { string: 'every day at 9am', isRecurring: true },
        service: 'email',
        notifyUid: 'u1',
      });
      expect(sentBody()).toEqual({
        due: { string: 'every day at 9am', is_recurring: true },
        service: 'email',
        notify_uid: 'u1',
      });
      expect(reminder).toEqual(expectedAbsoluteReminder);
    });

    it('validates reminderId and due', async () => {
      await expect(todoist.reminders.updateReminder({ reminderId: '' })).rejects.toThrow(
        new TodoistError('reminderId is required to updateReminder'),
      );
      await expect(todoist.reminders.updateReminder({ reminderId: 'r1', due: { lang: 'en' } })).rejects.toThrow(
        new TodoistError('due.date or due.string is required to updateReminder'),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('deleteReminder', () => {
    it('handles 204', async () => {
      mockFetch.mockResolvedValue(noContentResponse());
      await expect(todoist.reminders.deleteReminder('r1')).resolves.toBeUndefined();
      expect(mockFetch.mock.calls[0][0]).toBe(`${API}reminders/r1`);
      expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    });

    it('requires reminderId', async () => {
      await expect(todoist.reminders.deleteReminder('')).rejects.toThrow(
        new TodoistError('reminderId is required to deleteReminder'),
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
