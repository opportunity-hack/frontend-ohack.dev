import React, { useCallback, useEffect, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  createGatewayKey,
  deleteClass,
  endAllSessions,
  getGatewayUsage,
  learnErrorMessage,
  saveClass,
  setLearnModels,
  testLearnAi,
} from "../../../lib/learnApi";
import { getLesson } from "../lessonRegistry";

export const PASSCODE_MIN = 6; // keep in step with the backend's PASSCODE_MIN / PASSCODE_MAX
export const PASSCODE_MAX = 64;
const DEFAULT_BUDGET = 5;

const lessonTitle = (slug) => (getLesson(slug) && getLesson(slug).title) || slug;
const money = (n) => `$${Number(n).toFixed(2)}`;
const shortDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : null;
};

const PROBLEM_COPY = {
  timeout: "took too long",
  network: "couldn't be reached",
  empty: "answered with nothing",
};
const problemLabel = (problem) =>
  PROBLEM_COPY[problem] ||
  (String(problem).startsWith("http_") ? `refused (status ${String(problem).slice(5)})` : "didn't answer");

/** True when a class and the AI are both ready — the setup panel then starts closed. */
export const isSetUp = (config) => config.events.length > 0 && Boolean(config.gateway_configured);

function ClassDialog({ editing, lessons, onClose, onSave }) {
  const [name, setName] = useState(editing ? editing.name : "");
  const [lesson, setLesson] = useState(editing ? editing.lesson : (lessons[0] && lessons[0].slug) || "");
  const [passcode, setPasscode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const typed = passcode.trim().replace(/\s+/g, " ");
  const passcodeOk = typed ? typed.length >= PASSCODE_MIN && typed.length <= PASSCODE_MAX : Boolean(editing);
  const canSave = Boolean(name.trim()) && Boolean(lesson) && passcodeOk && !saving;

  const submit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError("");
    try {
      await onSave({ slug: editing ? editing.slug : undefined, name: name.trim(), lesson, passcode: typed });
    } catch (err) {
      // Stay open with what they typed: nothing was saved.
      setError(learnErrorMessage(err, "That didn't save. Please try again."));
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle>{editing ? "Change this class" : "Add a class"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Class name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              helperText="Only you see this. Example: Coding in Color - Dec 11, 10:55"
              slotProps={{ htmlInput: { maxLength: 60 } }}
              autoFocus
              fullWidth
            />
            <FormControl fullWidth>
              <InputLabel id="learn-lesson-label">Lesson</InputLabel>
              <Select labelId="learn-lesson-label" label="Lesson" value={lesson} onChange={(e) => setLesson(e.target.value)}>
                {lessons.map((l) => (
                  <MenuItem key={l.slug} value={l.slug}>
                    {lessonTitle(l.slug)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label={editing ? "New passcode (optional)" : "Class passcode"}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              error={Boolean(typed) && !passcodeOk}
              helperText={
                editing
                  ? "Leave blank to keep the current passcode. A new one is needed by anyone joining from now on."
                  : `Students type this to join - write it on the board. Capitals and extra spaces don't matter. ${PASSCODE_MIN} to ${PASSCODE_MAX} characters.`
              }
              slotProps={{ htmlInput: { maxLength: 200, autoComplete: "off", spellCheck: false } }}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!canSave}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add class"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function ConfirmDialog({ title, children, action, danger, onCancel, onConfirm }) {
  return (
    <Dialog open onClose={onCancel}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="contained" color={danger ? "error" : "primary"} onClick={onConfirm}>
          {action}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function ClassesSection({ config, busy, run }) {
  const [dialog, setDialog] = useState(null); // {editing} | null
  const [removing, setRemoving] = useState(null);
  const [signOut, setSignOut] = useState(false);

  return (
    <Box component="section" aria-labelledby="learn-classes-heading">
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography id="learn-classes-heading" variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
          1. Classes
        </Typography>
        <Button variant="outlined" size="small" onClick={() => setDialog({ editing: null })}>
          Add a class
        </Button>
      </Stack>
      {config.events.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No class yet. Add one with a passcode, write the passcode on the board, and students join at
          ohack.dev/learn.
        </Typography>
      ) : (
        <Stack divider={<Divider flexItem />}>
          {config.events.map((cls) => (
            <Stack key={cls.slug} direction="row" spacing={1} alignItems="center" sx={{ py: 1 }} flexWrap="wrap" useFlexGap>
              <Box sx={{ flex: 1, minWidth: 180 }}>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {cls.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {lessonTitle(cls.lesson)}
                  {shortDate(cls.updated_at) ? ` · passcode set ${shortDate(cls.updated_at)}` : ""}
                </Typography>
              </Box>
              {cls.source === "server" ? (
                <Chip size="small" label="Server setting - can't be changed here" />
              ) : (
                <>
                  <Button size="small" onClick={() => setDialog({ editing: cls })} aria-label={`Change ${cls.name}`}>
                    Change
                  </Button>
                  <Button size="small" color="error" disabled={busy} onClick={() => setRemoving(cls)} aria-label={`Delete ${cls.name}`}>
                    Delete
                  </Button>
                </>
              )}
            </Stack>
          ))}
        </Stack>
      )}
      {config.events.length > 0 && config.token_secret_source !== "server" && (
        <Button size="small" sx={{ mt: 1 }} disabled={busy} onClick={() => setSignOut(true)}>
          Sign everyone out
        </Button>
      )}

      {dialog && (
        <ClassDialog
          editing={dialog.editing}
          lessons={config.lessons || []}
          onClose={() => setDialog(null)}
          onSave={async (fields) => {
            await run((auth) => saveClass(fields, auth), dialog.editing ? "Class saved." : "Class added.", { rethrow: true });
            setDialog(null);
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={`Delete “${removing.name}”?`}
          action="Delete class"
          danger
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            run((auth) => deleteClass(removing.slug, auth), "Class deleted.");
            setRemoving(null);
          }}
        >
          <DialogContentText>
            Its passcode stops working, its student list is removed, and anyone still in it is asked to
            join again. The code in their browser tab stays.
          </DialogContentText>
        </ConfirmDialog>
      )}
      {signOut && (
        <ConfirmDialog
          title="Sign everyone out?"
          action="Sign everyone out"
          danger
          onCancel={() => setSignOut(false)}
          onConfirm={() => {
            run((auth) => endAllSessions(auth), "Everyone was signed out.");
            setSignOut(false);
          }}
        >
          <DialogContentText>
            Every student in every class is asked for the passcode again within a few seconds. Their
            code stays in their browser tab. Useful after changing a passcode.
          </DialogContentText>
        </ConfirmDialog>
      )}
    </Box>
  );
}

function ModelsEditor({ config, busy, run }) {
  const locked = config.models_source === "server";
  const startOrder = useCallback(
    () => [...config.models, ...(config.model_choices || []).filter((m) => !config.models.includes(m))],
    [config.models, config.model_choices]
  );
  const [order, setOrder] = useState(startOrder);
  const [chosen, setChosen] = useState(() => new Set(config.models));
  useEffect(() => {
    setOrder(startOrder());
    setChosen(new Set(config.models));
  }, [config.models, startOrder]);

  const picked = order.filter((m) => chosen.has(m));
  const changed = picked.join("|") !== config.models.join("|");
  const move = (index, by) => {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setOrder(next);
  };
  const toggle = (model) => {
    const next = new Set(chosen);
    if (next.has(model)) next.delete(model);
    else next.add(model);
    setChosen(next);
  };

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        Which AI writes the stories
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        {locked
          ? "Fixed by a server setting (LEARN_AI_MODELS)."
          : "The first one is asked first; the next is the backup if it fails or is slow."}
      </Typography>
      {order.map((model, index) => (
        <Stack key={model} direction="row" alignItems="center" spacing={0.5}>
          <FormControlLabel
            sx={{ flex: 1, mr: 0 }}
            control={<Checkbox size="small" checked={chosen.has(model)} disabled={locked || busy} onChange={() => toggle(model)} />}
            label={
              <Typography variant="body2">
                {chosen.has(model) ? `${picked.indexOf(model) + 1}. ` : ""}
                {model}
                {model === "muse-spark" ? " - prompts may be used by Meta to train its models" : ""}
              </Typography>
            }
          />
          <Button size="small" sx={{ minWidth: 36 }} disabled={locked || busy || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${model} up`}>
            ↑
          </Button>
          <Button size="small" sx={{ minWidth: 36 }} disabled={locked || busy || index === order.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${model} down`}>
            ↓
          </Button>
        </Stack>
      ))}
      {!locked && (
        <Button
          size="small"
          variant="outlined"
          sx={{ mt: 0.5 }}
          disabled={busy || !changed || picked.length === 0}
          onClick={() => run((auth) => setLearnModels(picked, auth), "AI order saved.")}
        >
          Save AI order
        </Button>
      )}
    </Box>
  );
}

function AiSection({ config, busy, run, authRef, onSnack }) {
  const gateway = config.gateway || {};
  const ready = Boolean(config.gateway_configured);
  const [usage, setUsage] = useState(null);
  const [keyDialog, setKeyDialog] = useState(false);
  const [budget, setBudget] = useState(String(DEFAULT_BUDGET));
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState(null);

  const loadUsage = useCallback(async () => {
    try {
      setUsage(await getGatewayUsage(authRef.current));
    } catch (err) {
      setUsage(null); // "unknown", never "$0 spent"
    }
  }, [authRef]);

  useEffect(() => {
    if (ready) loadUsage();
    else setUsage(null);
  }, [ready, gateway.alias, loadUsage]);

  const test = async () => {
    setTesting(true);
    setResults(null);
    try {
      const out = await testLearnAi(authRef.current);
      setResults(out.results || []);
      loadUsage();
    } catch (err) {
      onSnack(learnErrorMessage(err, "The test couldn't run. Please try again."), "error");
    } finally {
      setTesting(false);
    }
  };

  const budgetNumber = Number(budget);
  const budgetOk = budget.trim() !== "" && Number.isFinite(budgetNumber) && budgetNumber >= 1 && budgetNumber <= 25;
  const limit = (usage && usage.max_budget) || gateway.max_budget;

  let status;
  if (gateway.source === "server") status = "AI key: set by a server setting (LEARN_GATEWAY_KEY).";
  else if (!ready) status = "No AI key yet. Until you create one, Level 5 tells students the AI is unavailable.";
  else {
    const parts = ["AI key is ready"];
    if (usage && usage.available && limit) parts.push(`${money(usage.spend)} of ${money(limit)} used`);
    else if (limit) parts.push(`${money(limit)} spending limit`);
    if (shortDate(gateway.expires_at)) parts.push(`works until ${shortDate(gateway.expires_at)}`);
    status = parts.join(" · ");
  }

  return (
    <Box component="section" aria-labelledby="learn-ai-heading">
      <Typography id="learn-ai-heading" variant="subtitle1" component="h3" sx={{ fontWeight: 700, mb: 0.5 }}>
        2. The AI for Level 5
      </Typography>
      <Typography variant="body2" sx={{ color: ready ? "success.main" : "text.primary" }} role="status">
        {ready ? "✓ " : ""}
        {status}
      </Typography>
      {ready && usage && usage.available && limit && usage.spend >= limit && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          The spending limit is used up, so the AI has stopped answering. Create a new key to keep going.
        </Alert>
      )}
      {gateway.source !== "server" && !gateway.can_create && (
        <Alert severity="info" sx={{ mt: 1 }}>
          This server can't create AI keys yet: LITELLM_MASTER_KEY or GATEWAY_KEY_ENCRYPTION_KEY is
          missing on the backend.
        </Alert>
      )}
      <Stack direction="row" spacing={1} sx={{ my: 1.5 }} flexWrap="wrap" useFlexGap>
        {gateway.source !== "server" && (
          <Button variant={ready ? "outlined" : "contained"} size="small" disabled={busy || !gateway.can_create} onClick={() => setKeyDialog(true)}>
            {ready ? "Replace AI key" : "Create AI key"}
          </Button>
        )}
        <Button variant="outlined" size="small" disabled={!ready || testing} onClick={test}>
          {testing ? "Testing… (up to a minute)" : "Test the AI"}
        </Button>
      </Stack>
      {results && (
        <Stack spacing={1} sx={{ mb: 1.5 }} aria-label="AI test results">
          {results.map((r) => (
            <Box key={r.model}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: r.ok ? "success.main" : "error.main" }}>
                {r.ok ? "✓" : "✗"} {r.model} · {r.ok ? `answered in ${r.seconds} s` : `${problemLabel(r.problem)} (${r.seconds} s)`}
              </Typography>
              {r.sample && (
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>
                  {r.sample}
                </Typography>
              )}
            </Box>
          ))}
        </Stack>
      )}
      <ModelsEditor config={config} busy={busy} run={run} />

      {keyDialog && (
        <ConfirmDialog
          title={ready ? "Replace the AI key?" : "Create the AI key?"}
          action={ready ? "Replace key" : "Create key"}
          onCancel={() => setKeyDialog(false)}
          onConfirm={() => {
            if (!budgetOk) return;
            run((auth) => createGatewayKey(budgetNumber, auth), "AI key created.");
            setKeyDialog(false);
          }}
        >
          <DialogContentText sx={{ mb: 2 }}>
            The server asks the OHack AI gateway for a key that can spend up to this much on stories
            and works for 30 days. When the limit is reached the AI stops answering - that is the cost
            stop. {ready ? "The current key stops working." : ""} You never see or copy the key.
          </DialogContentText>
          <TextField
            label="Spending limit (dollars)"
            type="number"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            error={!budgetOk}
            helperText="From 1 to 25. A story costs a fraction of a cent; $5 covers several classes."
            slotProps={{ htmlInput: { min: 1, max: 25, step: 1 } }}
            fullWidth
          />
        </ConfirmDialog>
      )}
    </Box>
  );
}

/**
 * "Set up" on /admin/learn: classes and their passcodes, the AI key and the
 * model order. Everything is saved through the backend (Firestore) — no server
 * secret has to be edited for a class. The panel starts open until a class and
 * the AI are both ready.
 */
export default function ClassroomSetup({ config, authRef, onConfig, onSnack }) {
  const [busy, setBusy] = useState(false);

  // Every save answers with the fresh settings. `call(auth)` gets the current token here.
  const run = useCallback(
    async (call, done, { rethrow = false } = {}) => {
      setBusy(true);
      try {
        const next = await call(authRef.current);
        onConfig(next);
        onSnack(done, "success");
      } catch (err) {
        if (rethrow) throw err;
        onSnack(learnErrorMessage(err, "That didn't save. Please try again."), "error");
      } finally {
        setBusy(false);
      }
    },
    [authRef, onConfig, onSnack]
  );

  return (
    <Accordion defaultExpanded={!isSetUp(config)} disableGutters variant="outlined">
      <AccordionSummary expandIcon={<span aria-hidden="true">▾</span>} aria-controls="learn-setup-body" id="learn-setup-header">
        <Typography variant="h6" component="h2">
          Set up
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ ml: 1.5, alignSelf: "center" }}>
          {isSetUp(config)
            ? `${config.events.length} ${config.events.length === 1 ? "class" : "classes"} · AI ready`
            : "Add a class and create the AI key - both happen here"}
        </Typography>
      </AccordionSummary>
      <AccordionDetails id="learn-setup-body">
        <Stack spacing={3} divider={<Divider flexItem />}>
          <ClassesSection config={config} busy={busy} run={run} />
          <AiSection config={config} busy={busy} run={run} authRef={authRef} onSnack={onSnack} />
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
