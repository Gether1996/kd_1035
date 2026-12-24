import { HttpErrorResponse } from '@angular/common/http';
import { AddOnce } from './add-once';

interface Row {
  id: number;
  name: string;
}

describe('AddOnce', () => {
  const lost = () => new HttpErrorResponse({ status: 0 });

  /** a server that saves everything, its answers and its list may get lost */
  function setup() {
    const rows: Row[] = [{ id: 1, name: 'old' }];
    const net = { post: true, list: true };
    const adds = new AddOnce<string, Row>({
      post: async (name) => {
        const row = { id: rows.length + 1, name };
        rows.push(row);
        if (!net.post) throw lost();
        return row;
      },
      list: async () => {
        if (!net.list) throw lost();
        return [...rows];
      },
      same: (row, name) => row.name === name,
      change: async (row, name) => Object.assign(rows.find((r) => r.id === row.id)!, { name }),
    });
    return { rows, net, adds, shown: [rows[0]] };
  }

  it('finds the row whose answer got lost', async () => {
    const { rows, net, adds, shown } = setup();
    net.post = false;
    expect(await adds.add('new', shown)).toEqual({ id: 2, name: 'new' });
    expect(rows.length).toBe(2);
  });

  it('offline: trying again later makes no second one, also when the form was changed meanwhile', async () => {
    for (const again of ['new', 'newer']) {
      const { rows, net, adds, shown } = setup();
      net.post = net.list = false;
      await expect(adds.add('new', shown)).rejects.toBeInstanceOf(HttpErrorResponse);
      // still offline: nothing more is sent
      await expect(adds.add(again, shown)).rejects.toBeInstanceOf(HttpErrorResponse);
      net.post = net.list = true;
      expect(await adds.add(again, shown)).toEqual({ id: 2, name: again });
      expect(rows.length).toBe(2);
      // the next one is a new one
      expect((await adds.add('third', rows)).id).toBe(3);
    }
  });

  it('the answer to the second try may get lost too', async () => {
    const rows: Row[] = [];
    let id = 0;
    let online = false;
    const post = async (name: string) => {
      const row = { id: ++id, name };
      rows.push(row);
      if (!online) throw lost();
      return row;
    };
    let listed = 0;
    const adds = new AddOnce<string, Row>({
      post,
      // the list answers only once in between
      list: async () => {
        if (!online && ++listed !== 2) throw lost();
        return [...rows];
      },
      same: (row, name) => row.name === name,
      // like an alarm: a new one instead of the old one
      change: async (row, name) => {
        rows.splice(rows.indexOf(rows.find((r) => r.id === row.id)!), 1);
        return post(name);
      },
    });
    await expect(adds.add('a', [])).rejects.toBeInstanceOf(HttpErrorResponse);
    await expect(adds.add('b', [])).rejects.toBeInstanceOf(HttpErrorResponse);
    online = true;
    await adds.add('c', []);
    expect(rows.map((r) => r.name)).toEqual(['c']);
  });

  it.each([
    ['that never reached the server', lost()],
    ['the server refused', new HttpErrorResponse({ status: 429 })],
  ])('a change %s leaves the first version to be found', async (_, error) => {
    const { rows, net, adds, shown } = setup();
    const change = adds['requests'].change;
    let reach = false;
    adds['requests'].change = async (row, name) => {
      if (!reach) throw error;
      return change(row, name);
    };
    net.post = net.list = false;
    await expect(adds.add('a', shown)).rejects.toBeInstanceOf(HttpErrorResponse);
    net.list = true;
    await expect(adds.add('b', shown)).rejects.toBeInstanceOf(HttpErrorResponse);
    net.post = reach = true;
    expect(await adds.add('b', shown)).toEqual({ id: 2, name: 'b' });
    expect(rows.length).toBe(2);
  });

  it('a row that was there before is not taken for the lost one, one seen in the list is not changed', async () => {
    const { rows, net, adds, shown } = setup();
    net.post = net.list = false;
    await expect(adds.add('old', shown)).rejects.toBeInstanceOf(HttpErrorResponse);
    net.post = net.list = true;
    expect(await adds.add('other', [...rows])).toEqual({ id: 3, name: 'other' });
    expect(rows.map((r) => r.name)).toEqual(['old', 'old', 'other']);
  });

  it('a refusal is a refusal', async () => {
    let listed = 0;
    const adds = new AddOnce<string, Row>({
      post: () => Promise.reject(new HttpErrorResponse({ status: 400 })),
      list: async () => (listed++, []),
      same: () => true,
      change: async (row) => row,
    });
    await expect(adds.add('x', [])).rejects.toMatchObject({ status: 400 });
    await expect(adds.add('x', [])).rejects.toMatchObject({ status: 400 });
    expect(listed).toBe(0);
  });
});
