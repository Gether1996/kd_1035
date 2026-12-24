import { HttpErrorResponse } from '@angular/common/http';

/** no answer, or one of a server in trouble: what was sent may be saved all the same */
function maybeSaved(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
}

interface Requests<Sent, Row> {
  post: (sent: Sent) => Promise<Row>;
  /** what the server has now */
  list: () => Promise<Row[]>;
  same: (row: Row, sent: Sent) => boolean;
  /** the saved one made into what the form says now */
  change: (row: Row, sent: Sent) => Promise<Row>;
}

/**
 * Adds a row without making two of it: when the answer to a save got lost, "try again" first looks whether the row is
 * there already.
 */
export class AddOnce<Sent, Row extends { id: number }> {
  /** everything sent without an answer (the newest first) and the rows there were before it */
  private lost: { sent: Sent[]; before: Set<number> } | null = null;

  constructor(private readonly requests: Requests<Sent, Row>) {}

  /** `shown` = the rows the page shows */
  async add(sent: Sent, shown: readonly Row[]): Promise<Row> {
    const { post, same, change } = this.requests;
    let before = new Set(shown.map((row) => row.id));
    let save = () => post(sent);
    let tried = [sent];
    const earlier = this.lost;
    if (this.lost) {
      const there = await this.find();
      if (there && same(there, sent)) {
        this.lost = null;
        return there;
      }
      // seen in the list already: this is another one
      if (there && !shown.some((row) => row.id === there.id)) {
        before = this.lost.before;
        tried = [sent, ...this.lost.sent];
        save = () => change(there, sent);
      }
      this.lost = null;
    }
    try {
      return await save();
    } catch (error) {
      if (!maybeSaved(error)) {
        // the change was refused: the first version is still there
        if (tried.length > 1) this.lost = earlier;
        throw error;
      }
      this.lost = { sent: tried, before };
      const there = await this.find().catch(() => null);
      // an older version: the change itself was not saved
      if (!there || !same(there, sent)) throw error;
      this.lost = null;
      return there;
    }
  }

  private async find(): Promise<Row | undefined> {
    const { sent, before } = this.lost!;
    const added = (await this.requests.list()).filter((row) => !before.has(row.id));
    return sent.map((tried) => added.find((row) => this.requests.same(row, tried))).find(Boolean);
  }
}
