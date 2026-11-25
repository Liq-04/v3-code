# Voice discussions

Dictation edits a composer draft and never submits a turn. A voice discussion is the one exception:
each line the user finishes on the call's media socket (`/ws/discussion`) is sent to the thread's
agent by the server as its own turn, with the spoken text kept as `context.discussion` on the
message. The server sets that attribution, and client sends that claim it are stripped, so the
call's transcript can be derived from the thread's messages.

The call keeps the thread's runtime mode; only the call prompt asks the agent not to change anything
until the user hangs up, when the end-of-call effect queues one more turn to do what the call agreed
on. Switching to Plan mode instead would replace Claude's process on every call and route its reads
through approvals.

Audio is temporary client input. A discussion also sends the agent's text to the voice synthesizer
configured in server settings.
