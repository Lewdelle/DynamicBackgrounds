  function SettingsIntervalRow({ interval, disabled }) {
    const e = React.createElement;
    const [draft, setDraft] = React.useState(null);
    const standard = defaultSettings.slideshow.interval;

    const commit = () => {
      if (draft === null) return;
      setDraft(null);
      const seconds = draft.trim() === "" ? NaN : Number(draft);
      if (!Number.isFinite(seconds) || draft === String(interval / 1000)) return;
      setzeEinstellung("slideshow", "interval", Math.max(1, seconds) * 1000);
    };

    return e("div", { className: "DynamicBackgrounds-row" + (disabled ? " is-disabled" : "") },
      e("span", { className: "DynamicBackgrounds-rowLabel" }, "Interval"),
      e("span", { className: "DynamicBackgrounds-settings-interval" },
        e("input", {
          type: "number",
          className: "DynamicBackgrounds-numField",
          "aria-label": "Slideshow interval in seconds",
          min: 1,
          step: "any",
          disabled,
          value: draft ?? String(interval / 1000),
          onChange: event => setDraft(event.target.value),
          onBlur: commit,
          onKeyDown: event => {
            if (event.key === "Enter") commit();
          }
        }),
        e("span", null, "s"),
        e("button", {
          type: "button",
          className: "DynamicBackgrounds-valueReset",
          "aria-label": "Reset interval",
          title: "Reset",
          disabled: disabled || interval === standard,
          onClick: () => {
            setDraft(null);
            setzeEinstellung("slideshow", "interval", standard);
          }
        }, e("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "currentColor", "aria-hidden": true },
          e("path", { d: BAR_ICONS.reset })))
      )
    );
  }

  function SettingsCategoryRow({ settings, disabled }) {
    const e = React.createElement;
    const categories = settings.categories.filter(category => !privacy.sperre(category)).sort(vergleicheKategorien);
    const selected = diashowKategorien(settings.slideshow);

    const chip = (key, label, active, onClick) => e("button", {
      key,
      type: "button",
      className: "DynamicBackgrounds-filterChip" + (active ? " active" : ""),
      "aria-pressed": active,
      disabled,
      onClick
    }, label);

    const toggle = category => setzeKategorienFilter(selected.includes(category)
      ? selected.filter(other => other !== category)
      : [...selected, category]);

    return e("div", { className: "DynamicBackgrounds-row stacked" + (disabled ? " is-disabled" : "") },
      e("span", { className: "DynamicBackgrounds-rowLabel" }, "Categories"),
      e("span", { className: "DynamicBackgrounds-rowNote" },
        categories.length ? "The slideshow only uses the selected categories." : "No categories yet."),
      categories.length > 0 && e("div", { className: "DynamicBackgrounds-filterChips" },
        chip("all", "All", selected.length === 0, () => setzeKategorienFilter([])),
        categories.map(category => chip("category-" + category, category, selected.includes(category), () => toggle(category))))
    );
  }

  function SettingsDeleteRow() {
    const e = React.createElement;
    const [status, setStatus] = React.useState({ state: "idle" });
    const describe = (state, reason) => ({
      deleting: "Deleting...",
      done: "The database has been deleted.",
      blocked: "Another connection to the database is still open. Restart Discord and try again.",
      failed: "Deleting the database failed" + (reason ? ": " + reason : ".")
    })[state];

    const finish = (state, type, reason) => {
      setStatus({ state, reason });
      UI.showToast(describe(state, reason), { type });
    };

    const clear = () => {
      setStatus({ state: "deleting" });
      backgroundLayer.removeImage();
      slideshowClock.stop();
      setzeEinstellung("slideshow", "enabled", false);
      speicher.leeren({
        geleert: oldIds => {
          offenerManager?.setImages(previous => previous.filter(image => !oldIds.has(image.id)));
          finish("done", "success");
        },
        blockiert: () => finish("blocked", "warning"),
        fehler: error => {
          console.error(error);
          finish("failed", "error", error?.message);
        }
      });
    };

    const confirm = () => UI.showConfirmationModal(
      "Delete database",
      "Every saved image will be permanently deleted. Your backup is kept.",
      { danger: true, confirmText: "Delete", onConfirm: clear }
    );

    const problem = status.state === "blocked" || status.state === "failed";

    return e("div", { className: "DynamicBackgrounds-row" },
      e("span", { className: "DynamicBackgrounds-rowLabel" }, "Delete database"),
      e("span", {
        className: "DynamicBackgrounds-rowNote" + (problem ? " DynamicBackgrounds-settings-problem" : ""),
        role: "status"
      }, describe(status.state, status.reason) ?? "Removes all saved images."),
      e("button", {
        type: "button",
        className: "DynamicBackgrounds-settings-danger",
        disabled: status.state === "deleting",
        onClick: confirm
      }, "Delete")
    );
  }

  function SettingsPage() {
    const e = React.createElement;
    const [settings] = useSettings();
    usePrivacy();
    const { belohnungen } = useErfolge();
    const { transition, slideshow } = settings;

    const effectGrid = (label, kind, types, value, key, disabled) => {
      const effects = waehlbareArten(types, belohnungen, kind);
      return e("fieldset", { className: "DynamicBackgrounds-settings-lock", disabled },
        e(EffectGrid, {
          label,
          kind,
          effects,
          value,
          gesperrt: gesperrteExtras(belohnungen, kind, effects.map(([name]) => name)),
          onSelect: name => setzeEinstellung("transition", key, name)
        }));
    };

    const switchRow = (group, key, label, note, disabled) => e(SwitchRow, {
      label,
      note,
      disabled,
      checked: group ? settings[group][key] : settings[key],
      onChange: value => setzeEinstellung(group, key, value)
    });

    const section = (id, title, ...children) => e(SettingsSection, { id, title, settings }, ...children);

    return e("div", { className: "DynamicBackgrounds-settings" },
      section("transitions", "Transitions",
        switchRow("transition", "enabled", "Enable transitions", "Animate the change between two backgrounds."),
        e(SliderRow, {
          label: "Duration",
          value: transition.duration,
          min: 0,
          max: 10000,
          step: 100,
          suffix: " ms",
          standard: defaultSettings.transition.duration,
          disabled: !transition.enabled,
          onCommit: value => setzeEinstellung("transition", "duration", value)
        }),
        effectGrid("Effect", "transition", transitionTypes, transition.type, "type", !transition.enabled)
      ),
      section("ambient", "Ambient effect",
        effectGrid("Ambient effect", "ambient", ambientTypes, transition.ambient, "ambient", false),
        e(SliderRow, {
          label: "Speed",
          value: transition.ambientSpeed,
          min: 10,
          max: 600,
          step: 10,
          suffix: " %",
          standard: defaultSettings.transition.ambientSpeed,
          disabled: transition.ambient === "none",
          onCommit: value => setzeEinstellung("transition", "ambientSpeed", value)
        })
      ),
      section("slideshow", "Slideshow",
        switchRow("slideshow", "enabled", "Enable slideshow", "Change the background automatically."),
        e(SettingsIntervalRow, { interval: slideshow.interval, disabled: !slideshow.enabled }),
        switchRow("slideshow", "shuffle", "Shuffle", "Show each image once per shuffle round.", !slideshow.enabled),
        e(SettingsCategoryRow, { settings, disabled: !slideshow.enabled })
      ),
      section("appearance", "Manager and theme",
        e(EffectGrid, {
          label: "Stack hover effect",
          kind: "hover",
          effects: [...Object.entries(hoverEffects), [HOVER_RANDOM, "Random"]],
          value: settings.hoverEffect ?? HOVER_STANDARD,
          onSelect: name => setzeEinstellung(null, "hoverEffect", name)
        }),
        switchRow(null, "enableDrop", "Drop area",
          "Places the manager window in front of Discord's own drop area so you can drag images into it."),
        switchRow(null, "overwriteCSS", "Override theme variable",
          "Gives another theme's background variable the current image. Without a matching variable the theme stays as it is."),
        switchRow(null, "addContextMenu", "Context menu entry", "Adds entries to Discord's image and server menus.")
      ),
      section("data", "Data", e(SettingsDeleteRow)),
      e(HelpSection, { settings })
    );
  }

  function ContactRow({ label, note, template, address }) {
    const version = encodeURIComponent(meta.version);
    const form = `${meta.website}/issues/new?template=${template}&version=${version}`;
    const mail = `mailto:${address}?subject=${encodeURIComponent(`${meta.name} ${meta.version}: ${label}`)}`;
    const link = (key, href, text) => jsx('a', {
      key, href, target: '_blank', rel: 'noreferrer', 'aria-label': `${label}: ${text}`,
      className: 'DynamicBackgrounds-filterChip'
    }, text);
    const copy = async () => {
      try {
        await DiscordNative.clipboard.copy(address);
        UI.showToast('E-mail address copied', { type: 'success' });
      } catch (error) {
        console.error('[DynamicBackgrounds] Copying the address failed:', error);
        UI.showToast('The address could not be copied: ' + address, { type: 'error' });
      }
    };
    return jsx('div', { className: 'DynamicBackgrounds-row stacked' }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
        jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, note),
        jsx('span', { key: 'a', className: 'DynamicBackgrounds-rowNote' }, address)
      ]),
      jsx('div', { key: 'k', className: 'DynamicBackgrounds-filterChips' }, [
        link('form', form, 'GitHub form'),
        link('mail', mail, 'E-mail'),
        jsx('button', {
          key: 'copy', type: 'button', 'aria-label': `${label}: Copy address`,
          className: 'DynamicBackgrounds-filterChip', onClick: copy
        }, 'Copy address')
      ])
    ]);
  }

  function HelpSection({ settings }) {
    return jsx(SettingsSection, {
      id: 'help', title: 'Help and feedback', settings,
      hint: 'Nothing is sent by the plugin itself. The GitHub form needs an account and is public, an e-mail is private.'
    }, [
      jsx(ContactRow, { key: 'bug', label: 'Report a bug', note: 'Something does not work as it should.', template: 'bug_report.yml', address: 'peaches@lewdelle.de' }),
      jsx(ContactRow, { key: 'idea', label: 'Ideas and feedback', note: 'Suggestions, questions and everything else.', template: 'feature_request.yml', address: 'ideas@lewdelle.de' }),
      jsx('div', { key: 'notes', className: 'DynamicBackgrounds-row' }, [
        jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' },
          jsx('span', { className: 'DynamicBackgrounds-rowLabel' }, 'Patch notes')),
        jsx('button', {
          key: 'open', type: 'button', className: 'DynamicBackgrounds-filterChip', onClick: () => showPatchNotes()
        }, 'Show')
      ]),
      jsx('div', { key: 'support', className: 'DynamicBackgrounds-row' }, [
        jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
          jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, 'Support Lewdelle'),
          jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, 'The plugin is free. A tip on Ko-fi is welcome.')
        ]),
        jsx('a', {
          key: 'kofi', href: 'https://ko-fi.com/lewdelle', target: '_blank', rel: 'noreferrer',
          className: 'DynamicBackgrounds-btn primary'
        }, [profilIcon(HEART_PATH, 'heart'), jsx('span', { key: 't' }, 'Support on Ko-fi')])
      ])
    ]);
  }

  function SwitchRow({ label, note, checked, onChange, disabled }) {
    return jsx('div', { className: 'DynamicBackgrounds-row' + (disabled ? ' is-disabled' : '') }, [
      jsx('div', { key: 't', className: 'DynamicBackgrounds-rowText' }, [
        jsx('span', { key: 'l', className: 'DynamicBackgrounds-rowLabel' }, label),
        note ? jsx('span', { key: 'n', className: 'DynamicBackgrounds-rowNote' }, note) : null
      ]),
      jsx('button', {
        key: 's',
        type: 'button',
        role: 'switch',
        'aria-checked': !!checked,
        'aria-label': label,
        disabled,
        className: 'DynamicBackgrounds-switch' + (checked ? ' on' : ''),
        onClick: () => onChange(!checked)
      }, jsx('span', { className: 'DynamicBackgrounds-switchKnob' }))
    ]);
  }

