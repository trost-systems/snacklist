import React, { useState } from "react";
import { Device, Icon } from "./DisplayRound";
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

// ItemRow's _Tile (app/lib/list/list_view/item_row.dart) already puts
// brand and properties below the name. Only the quantity changes lines.
const groceries = [
  { art: "milk", name: "Whole milk", quantity: "2×", brand: "Organic Valley" },
  { art: "banana", name: "Bananas", quantity: "6×" },
  { art: "bread", name: "Sourdough", quantity: "1 loaf", properties: "Sliced" },
];

export function RowComparison() {
  document.title = "Snacklist · Grocery rows";
  return (
    <main className="sl2">
      {["Before", "After"].map((stage) => {
        const after = stage === "After";
        return (
          <section key={stage}>
            <h2 className="cp">{stage}</h2>
            <div className="confirmation cp">
              <div className="cp-bar">
                <button disabled data-open="picker">
                  Groceries <Icon path="M6 9l6 6 6-6" />
                </button>
                <button disabled>{copy.en.listEdit}</button>
              </div>
              <div className="scroll">
                <div className="cp-heading">
                  <button disabled>
                    Market <i />
                    <b>
                      {groceries.length} <small>items</small>
                    </b>
                    <Icon path="M6 9l6 6 6-6" />
                  </button>
                </div>
                {groceries.map(({ art, name, quantity, brand, properties }) => {
                  const detail = [after && quantity, brand, properties]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div className="cp-row" key={art}>
                      <input type="checkbox" disabled aria-label={name} />
                      <img alt="" src={`/synced/${art}.png`} />
                      <span>
                        {!after && <strong>{quantity} </strong>}
                        {name}
                        {detail && <small>{detail}</small>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
    </main>
  );
}
