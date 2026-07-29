In search.js, the debounce works by postponing the worker search until typing has paused for a short time.

Here is the flow:

1. Every time the input event fires, the code reads the current query and clears the results area immediately.
2. If the query is empty, or the worker index is not ready yet, it exits early and does nothing.
3. Before scheduling a new search, it cancels any previously scheduled one with `clearTimeout(searchTimeoutId)`.
4. It then creates a new timer with `setTimeout(...)`.
5. Only when that timer survives without being canceled does it send the search request to the worker with `worker.postMessage(...)`.

That is the debounce part: each keystroke resets the timer, so only the most recent input after a short pause actually triggers a search.

The delay is variable because `getSearchDelay(query)` returns different wait times based on query length:

- 1 to 2 characters: 250 ms
- 3 to 5 characters: 180 ms
- 6 to 10 characters: 120 ms
- more than 10 characters: 60 ms

So shorter queries wait longer before searching, while longer queries search sooner.

A couple of details matter here:

- `searchTimeoutId` stores the current timer so it can be canceled on the next keystroke.
- The `close` handler also clears the timeout, which prevents a delayed search from firing after the dialog is closed.
- `indexReady` prevents searches before the worker has finished loading the index.

Net effect: while the user is actively typing, the worker is quiet; once they pause, the latest query is searched, and the pause is shorter for longer, more specific queries.