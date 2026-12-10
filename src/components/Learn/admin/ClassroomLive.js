import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import {
  clearRoster,
  getLearnConfig,
  getRoster,
  learnErrorMessage,
  setKillSwitch,
} from "../../../lib/learnApi";
import { agoLabel, levelColumns, needsHelpCount, sortClassroom, TIER } from "./classroomSort";
import ClassroomSetup from "./ClassroomSetup";

export const POLL_MS = 3000;

const TIER_BG = {
  [TIER.HAND]: "rgba(226,85,46,0.14)",
  [TIER.ERRORS]: "rgba(226,85,46,0.08)",
  [TIER.STUCK]: "rgba(255,193,7,0.14)",
};

/**
 * Polls the roster every 3 seconds while the tab is visible. The token and org
 * are read through refs and the effect keys on their PRESENCE, so PropelAuth's
 * token rotation on tab refocus never restarts it. A failed poll keeps the last
 * good roster and flags `stale` — a class is never shown as empty by mistake.
 */
function useRoster({ event, accessToken, orgId, enabled }) {
  const [state, setState] = useState({ roster: null, stale: false, updatedAt: null, loaded: false });
  const authRef = useRef({ accessToken, orgId });
  authRef.current = { accessToken, orgId };
  const inFlight = useRef(false);
  const ready = Boolean(enabled && event && accessToken && orgId);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const roster = await getRoster(event, authRef.current);
      setState({ roster, stale: false, updatedAt: Date.now(), loaded: true });
    } catch (err) {
      setState((prev) => ({ ...prev, stale: true, loaded: true }));
    } finally {
      inFlight.current = false;
    }
  }, [event]);

  useEffect(() => {
    if (!ready) return undefined;
    setState({ roster: null, stale: false, updatedAt: null, loaded: false });
    const visible = () => document.visibilityState === "visible";
    const tick = () => {
      if (visible()) refresh();
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ready, refresh]);

  return { ...state, refresh };
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function CountTile({ label, value, tone }) {
  return (
    <Paper variant="outlined" sx={{ px: 2.5, py: 1.75, minWidth: 132, borderColor: tone || "divider" }}>
      <Typography variant="h4" component="p" sx={{ fontWeight: 700, color: tone || "text.primary", lineHeight: 1.1 }}>
        {value}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Paper>
  );
}

function LevelStrip({ columns }) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 1.5,
        gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: `repeat(${columns.length}, minmax(0, 1fr))` },
      }}
    >
      {columns.map((column) => (
        <Paper key={column.key} variant="outlined" sx={{ p: 1.5, minHeight: 92 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline">
            <Typography variant="subtitle2">{column.label}</Typography>
            <Typography variant="h6" component="span" sx={{ fontWeight: 700 }}>
              {column.names.length}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, wordBreak: "break-word" }}>
            {column.names.join(", ") || "—"}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}

function StudentList({ rows }) {
  if (!rows.length) {
    return (
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography>Nobody has joined this class yet.</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Students go to ohack.dev/learn, type their first name and the class passcode, and appear
          here within a few seconds.
        </Typography>
      </Paper>
    );
  }
  const hideSm = { display: { xs: "none", md: "table-cell" } };
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Students in this class">
        <TableHead>
          <TableRow>
            <TableCell>Student</TableCell>
            <TableCell>Working on</TableCell>
            <TableCell>Right now</TableCell>
            <TableCell>Last error</TableCell>
            <TableCell align="right" sx={hideSm}>Runs</TableCell>
            <TableCell align="right" sx={hideSm}>AI stories</TableCell>
            <TableCell sx={hideSm}>Last seen</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              sx={{ bgcolor: TIER_BG[row.tier] || "transparent", opacity: row.tier === TIER.AWAY ? 0.55 : 1 }}
            >
              <TableCell sx={{ fontWeight: 600 }}>
                {row.tier === TIER.HAND && <span aria-hidden="true">✋ </span>}
                {row.name}
                {row.reason && (
                  <Typography variant="caption" component="div" sx={{ color: "#B04A36", fontWeight: 600 }}>
                    {row.reason}
                  </Typography>
                )}
              </TableCell>
              <TableCell>{row.workingOn}</TableCell>
              <TableCell>{row.stateLabel}</TableCell>
              <TableCell sx={{ fontFamily: "monospace", fontSize: 13 }}>{row.errorLabel || "—"}</TableCell>
              <TableCell align="right" sx={hideSm}>{row.runs}</TableCell>
              <TableCell align="right" sx={hideSm}>{row.stories}</TableCell>
              <TableCell sx={hideSm}>{row.seenLabel}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function Check({ ok, children }) {
  return (
    <Typography variant="body2" sx={{ color: ok ? "success.main" : "error.main" }}>
      {ok ? "✓" : "✗"} {children}
    </Typography>
  );
}

function KillSwitchCard({ config, busy, onToggle }) {
  const [confirm, setConfirm] = useState(null); // the value about to be saved
  const on = config.effective === "on";
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} justifyContent="space-between" alignItems={{ sm: "center" }}>
        <Box>
          <Typography variant="h6" component="h2">
            Classroom is {on ? "ON" : "OFF"}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {on
              ? "Students can join, run code and call the AI."
              : "Students see “turned off”. Joining and the AI are stopped; code they already wrote stays in their tab."}
          </Typography>
        </Box>
        <FormControlLabel
          control={
            <Switch
              checked={!config.disabled}
              disabled={busy || config.env_disabled}
              onChange={(e) => setConfirm(!e.target.checked)}
              slotProps={{
                input: { role: "switch", "aria-label": "Classroom on or off", "aria-checked": !config.disabled },
              }}
            />
          }
          label={config.disabled ? "Off" : "On"}
        />
      </Stack>
      {config.env_disabled && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Turned off by a server setting (LEARN_DISABLED). This switch can't turn it back on - remove
          that setting on the backend.
        </Alert>
      )}
      <Stack spacing={0.25} sx={{ mt: 2 }}>
        <Check ok={config.events.length > 0}>
          {config.events.length > 0
            ? `Classes ready: ${config.events.map((e) => e.name).join(", ")}`
            : "No class yet - add one under Set up"}
        </Check>
        <Check ok={config.gateway_configured}>
          {config.gateway_configured ? "AI is ready for Level 5" : "No AI key yet - create one under Set up"}
        </Check>
      </Stack>
      <Dialog open={confirm !== null} onClose={() => setConfirm(null)}>
        <DialogTitle>{confirm ? "Turn the classroom off?" : "Turn the classroom back on?"}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {confirm
              ? "Within about 5 seconds students see “turned off”, nobody new can join and the AI stops answering. Their code stays in their browser tab."
              : "Students can join and call the AI again within about 5 seconds."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button
            variant="contained"
            color={confirm ? "error" : "primary"}
            onClick={() => {
              onToggle(confirm);
              setConfirm(null);
            }}
          >
            {confirm ? "Turn off" : "Turn on"}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

/**
 * /admin/learn — the teacher's live classroom: how many students are on right
 * now, who is working on which level, who needs help first, and the on/off
 * switch for the whole activity.
 */
export default function ClassroomLive({ accessToken, orgId, onSnack }) {
  const [config, setConfig] = useState(null);
  const [configError, setConfigError] = useState(false);
  const [event, setEvent] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const authRef = useRef({ accessToken, orgId });
  authRef.current = { accessToken, orgId };
  const hasAuth = Boolean(accessToken && orgId);

  const loadConfig = useCallback(async () => {
    setConfigError(false);
    try {
      const next = await getLearnConfig(authRef.current);
      setConfig(next);
    } catch (err) {
      setConfigError(true);
    }
  }, []);

  useEffect(() => {
    if (hasAuth) loadConfig();
  }, [hasAuth, loadConfig]);

  // Keep the picked class real: classes are added and deleted on this page.
  const slugs = config ? config.events.map((e) => e.slug).join("|") : "";
  useEffect(() => {
    if (!config) return;
    setEvent((current) =>
      config.events.some((e) => e.slug === current) ? current : (config.events[0] && config.events[0].slug) || ""
    );
  }, [slugs]); // keyed on the list of slugs, not the config object

  const { roster, stale, updatedAt, loaded, refresh } = useRoster({
    event,
    accessToken,
    orgId,
    enabled: Boolean(config),
  });
  const now = useNow();
  const rows = useMemo(() => sortClassroom(roster), [roster]);
  const columns = useMemo(() => levelColumns(rows, (roster && roster.levels) || 5), [rows, roster]);

  const toggle = async (disabled) => {
    setBusy(true);
    try {
      setConfig(await setKillSwitch(disabled, authRef.current));
      onSnack(disabled ? "Classroom turned off." : "Classroom turned on.", "success");
    } catch (err) {
      onSnack(learnErrorMessage(err, "That didn't save. Please try again."), "error");
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setConfirmClear(false);
    setBusy(true);
    try {
      const result = await clearRoster(event, authRef.current);
      onSnack(`Roster cleared (${result.removed} removed).`, "success");
      refresh();
    } catch (err) {
      onSnack(learnErrorMessage(err, "The roster wasn't cleared. Please try again."), "error");
    } finally {
      setBusy(false);
    }
  };

  if (configError) {
    return (
      <Alert severity="warning" action={<Button onClick={loadConfig}>Try again</Button>}>
        The classroom settings couldn't be loaded. That is a connection or server problem - it does
        not mean the classroom is off.
      </Alert>
    );
  }
  if (!config) return <Typography color="text.secondary">Loading the classroom…</Typography>;

  const counts = (roster && roster.counts) || { joined: 0, active: 0 };
  const picked = config.events.find((e) => e.slug === event);
  const className = picked ? picked.name : event;
  return (
    <Stack spacing={3}>
      <KillSwitchCard config={config} busy={busy} onToggle={toggle} />
      <ClassroomSetup config={config} authRef={authRef} onConfig={setConfig} onSnack={onSnack} />

      {config.events.length === 0 ? (
        <Alert severity="info">
          No class is set up yet. Add one under “Set up” above - it takes a name and a passcode.
        </Alert>
      ) : (
        <>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }} justifyContent="space-between">
            <FormControl size="small" sx={{ minWidth: 220 }}>
              <InputLabel id="learn-class-label">Class</InputLabel>
              <Select labelId="learn-class-label" label="Class" value={event} onChange={(e) => setEvent(e.target.value)}>
                {config.events.map((e) => (
                  <MenuItem key={e.slug} value={e.slug}>
                    {e.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                color={stale ? "warning" : "default"}
                label={
                  stale
                    ? "Reconnecting… showing the last list"
                    : updatedAt
                      ? `Updated ${agoLabel(Math.round((now - updatedAt) / 1000))}`
                      : "Loading…"
                }
                role="status"
              />
              <Button size="small" href="/learn" target="_blank" rel="noopener">
                Open /learn
              </Button>
              <Button size="small" color="error" disabled={busy || !counts.joined} onClick={() => setConfirmClear(true)}>
                Clear roster
              </Button>
            </Stack>
          </Stack>

          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            <CountTile label="Active now" value={counts.active} tone="#2F6E50" />
            <CountTile label="Joined today" value={counts.joined} />
            <CountTile label="Need help" value={needsHelpCount(rows)} tone={needsHelpCount(rows) ? "#E2552E" : undefined} />
          </Stack>

          {loaded && !roster ? (
            <Alert severity="warning">
              The class list couldn't be loaded yet. Still trying every few seconds…
            </Alert>
          ) : (
            <>
              <LevelStrip columns={columns} />
              <StudentList rows={rows} />
            </>
          )}
          <Typography variant="caption" color="text.secondary">
            “Active” means seen in the last 45 seconds. Only first names, levels and error types are
            kept, and they are deleted within a day. Student code and stories are never saved.
          </Typography>
        </>
      )}

      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)}>
        <DialogTitle>Clear this class's roster?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Removes every student from the list for “{className}” - use it between class periods.
            Anyone still working reappears within 20 seconds. Nothing on their screen changes.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={clear}>
            Clear roster
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
