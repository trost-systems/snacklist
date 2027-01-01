import React, { useState } from "react";
import { Device } from "./DisplayRound";
import copy from "./copy.json";
import "./confirmation.css";

function Setting({ before, section, label, detail, checked, onChange }) {
  const id = React.useId();
  const hint = (
    <span id={id} className="confirm-detail">
      {detail}
    </span>
  );
  return (
    <>
      <h4>{section}</h4>
      <button
        className="cp-toggle"
        role="switch"
        aria-label={label}
        aria-describedby={id}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
      >
        <span>
          {label}
          {!before && hint}
        </span>
        <i />
      </button>
      {before && hint}
    </>
  );
}

export function Confirmation() {
  document.title = "Snacklist · Display";
  const [screen, go] = useState("settings");
  const [before, setBefore] = useState(false);
  function compare(value) {
    setBefore(value);
    go("settings");
  }
  const [launch, restart] = useState(0);
  const [shake, setShake] = useState(true);
  const [trips, setTrips] = useState(false);
  return (
    <main className="confirmation">
      <div className="ak-pills" aria-label="Prototype controls">
        <button
          aria-pressed={before}
          className={before ? "on" : ""}
          onClick={() => compare(true)}
        >
          Before · CP
        </button>
        <button
          aria-pressed={!before}
          className={!before ? "on" : ""}
          onClick={() => compare(false)}
        >
          After
        </button>
        <button
          onClick={() => {
            go("list");
            restart(launch + 1);
          }}
        >
          ↻ Fresh start
        </button>
      </div>
      <Device
        key={launch}
        o="confirm"
        c={copy.en}
        t={(en) => en}
        scale={1}
        navigation={[screen, go]}
        renderSettings={(all, update) => (
          <>
            <Setting
              before={before}
              section="Display"
              label="Start with lists collapsed"
              detail="On this device, fold every section of every list when the app starts. Turn off to restore saved folds on the next start."
              checked={all}
              onChange={(all) => update({ all })}
            />
            <Setting
              before={before}
              section="Shopping trips"
              label="Detect trips from my ticks"
              detail="Use the items you tick off to tell when you’re shopping."
              checked={trips}
              onChange={setTrips}
            />
            <Setting
              before={before}
              section="Feedback"
              label="Shake to send feedback"
              detail="Shake your phone to report a problem with the screen."
              checked={shake}
              onChange={setShake}
            />
          </>
        )}
      />
    </main>
  );
}
