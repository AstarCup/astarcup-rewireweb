import { useState, type FormEvent } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import RadarChart from "@/components/RadarChart";
import { LoadingPane, LoginPane } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { useLauncher } from "@/lib/app-registry";
import { fmtInt } from "@/lib/format";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import { REG_STATUS_LABEL } from "@/lib/types";

type SkillKey = "accuracy" | "stamina" | "firstSight" | "strategy" | "experience";

const SKILLS: { key: SkillKey; label: string }[] = [
  { key: "accuracy", label: "准度" },
  { key: "stamina", label: "体力" },
  { key: "firstSight", label: "初见力" },
  { key: "strategy", label: "策略" },
  { key: "experience", label: "经验" },
];

const EMPTY_SKILLS: Record<SkillKey, string> = {
  accuracy: "",
  stamina: "",
  firstSight: "",
  strategy: "",
  experience: "",
};

function toNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export default function RegisterApp() {
  const { user, authLoading, login, settings, refreshAuth } = useSystem();
  const { openApp } = useLauncher();

  const [qq, setQq] = useState("");
  const [skills, setSkills] = useState<Record<SkillKey, string>>(EMPTY_SKILLS);
  const [customKey, setCustomKey] = useState("");
  const [customValue, setCustomValue] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyChecking, setKeyChecking] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [bindBusy, setBindBusy] = useState(false);

  const handleLogin = async () => {
    setLoginBusy(true);
    setLoginError(null);
    const err = await login();
    if (err) {
      setLoginError(err);
      setLoginBusy(false);
    }
  };

  const checkCustomKey = async (value: string) => {
    if (!value.trim()) {
      setKeyError(null);
      return;
    }
    setKeyChecking(true);
    setKeyError(null);
    const res = await api.post<{ hasIllegal: boolean }>("/api/content/check", {
      text: value.trim(),
    });
    setKeyChecking(false);
    if (!res.ok) {
      setKeyError(res.error.message);
    } else if (res.data.hasIllegal) {
      setKeyError("包含违规词");
    }
  };

  const bindGv0 = async () => {
    setBindBusy(true);
    setMessage(null);
    const res = await api.get<{ authUrl: string }>("/api/bind/url");
    if (res.ok && res.data?.authUrl) {
      window.location.href = res.data.authUrl;
      return;
    }
    setMessage(res.ok ? "未获取到授权地址" : res.error.message);
    setBindBusy(false);
  };

  if (authLoading) {
    return (
      <div className="app register-app">
        <LoadingPane text="正在检查登录状态…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app register-app">
        <div className="app-toolbar">
          <span className="app-toolbar__title">
            <XpIcon name="register" size={16} />
            比赛报名
          </span>
        </div>
        <div className="register-body app-scroll">
          <LoginPane
            title="登录后报名"
            busy={loginBusy}
            error={loginError}
            onLogin={() => void handleLogin()}
          />
        </div>
      </div>
    );
  }

  const status = user.registrationStatus || "not_registered";
  const already = status !== "not_registered";
  const regEnabled = String(settings?.registration_enabled ?? true) !== "false";
  const minPp = Number(settings?.min_pp_for_registration ?? 0);
  const maxPp = Number(settings?.max_pp_for_registration ?? 0);
  const pp = Number(user.pp) || 0;
  const ppOk = !(maxPp > 0) || (pp >= minPp && pp <= maxPp);
  const requireGv0 = String(settings?.use_gv0 ?? false) === "true";
  const gv0Bound = !!user.g0v0Bound;
  const canSubmit = regEnabled && ppOk && (!requireGv0 || gv0Bound) && qq.trim() !== "" && !busy;
  const skillChart = SKILLS.map((skill) => ({
    label: skill.label,
    value: toNumber(skills[skill.key]) ?? 0,
  }));
  if (customKey.trim() && customValue.trim() !== "") {
    skillChart.push({
      label: customKey.trim(),
      value: toNumber(customValue) ?? 0,
    });
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      setMessage("请先同意比赛手册");
      return;
    }
    if (keyError) {
      setMessage(keyError);
      return;
    }
    if (customValue.trim() !== "" && toNumber(customValue) === null) {
      setMessage("自定义值必须是数字");
      return;
    }
    setBusy(true);
    setMessage(null);
    const res = await api.post("/api/users", {
      username: user.username,
      country: user.country ?? "",
      avatar_url: user.avatarUrl,
      pp: user.pp,
      global_rank: user.globalRank,
      country_rank: user.countryRank,
      accuracy: toNumber(skills.accuracy),
      stamina: toNumber(skills.stamina),
      firstSight: toNumber(skills.firstSight),
      strategy: toNumber(skills.strategy),
      experience: toNumber(skills.experience),
      customKey: customKey.trim() || null,
      customValue: toNumber(customValue),
      qq: qq.trim(),
    });
    setBusy(false);
    if (res.ok) {
      setMessage("报名成功");
      setAgreed(false);
      setSkills(EMPTY_SKILLS);
      setCustomKey("");
      setCustomValue("");
      setQq("");
      await refreshAuth();
    } else {
      setMessage(res.error.message);
    }
  };

  return (
    <div className="app register-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="register" size={16} />
          比赛报名
        </span>
        <span className="app-toolbar__spacer" />
        <button type="button" className="xp-btn xp-btn--small" onClick={() => openApp("guide")}>
          比赛手册
        </button>
      </div>
      <div className="app-scroll register-body">
        {message && <div className="register-message">{message}</div>}

        <div className="xp-card">
          <div className="xp-card__title">账号</div>
          <div className="register-account">
            <span>用户名：{user.username}</span>
            <span>PP：{fmtInt(user.pp)}</span>
            <span>全球排名：{user.globalRank != null ? `#${fmtInt(user.globalRank)}` : "-"}</span>
            <span>地区：{user.country ?? "-"}</span>
            <span>
              报名状态：
              <span className={`xp-badge xp-badge--${status}`}>
                {REG_STATUS_LABEL[status] ?? status}
              </span>
            </span>
          </div>
        </div>

        {already ? (
          <div className="xp-card register-status">
            当前报名状态：{REG_STATUS_LABEL[status] ?? status}，无需重复报名
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)}>
            {!regEnabled && (
              <div className="register-warn">报名暂未开放，请关注官方公告</div>
            )}
            {maxPp > 0 && !ppOk && (
              <div className="register-warn">
                PP 不在报名区间 {fmtInt(minPp)} ~ {fmtInt(maxPp)}（当前 {fmtInt(pp)}）
              </div>
            )}
            {requireGv0 && !gv0Bound && (
              <div className="register-warn">
                报名比赛前需先绑定 g0v0 私服账号，绑定后才能提交报名
                <button
                  type="button"
                  className="xp-btn xp-btn--small"
                  disabled={bindBusy}
                  onClick={() => void bindGv0()}
                >
                  {bindBusy ? "正在跳转…" : "绑定 g0v0"}
                </button>
              </div>
            )}

            <div className="xp-card">
              <div className="xp-card__title">QQ 号</div>
              <input
                className="xp-input register-qq"
                type="text"
                value={qq}
                onChange={(e) => setQq(e.target.value)}
                aria-label="QQ 号"
                required
              />
              <div className="register-hint">
                方便 staff 与你联系 · QQ 群：
                <a href={site.contact.qqGroup} target="_blank" rel="noreferrer">
                  {site.contact.qqGroupNumber}
                </a>
              </div>
            </div>

            <div className="xp-card">
              <div className="xp-card__title">
                技能自评 <span className="register-optional">（0–10，选填）</span>
              </div>
              <div className="register-skill-layout">
                <div className="register-skills">
                  {SKILLS.map((skill) => (
                    <label key={skill.key} className="register-field">
                      <span>{skill.label}</span>
                      <input
                        className="xp-input"
                        type="number"
                        min="0"
                        max="10"
                        step="0.1"
                        placeholder="0–10"
                        value={skills[skill.key]}
                        onChange={(e) =>
                          setSkills((prev) => ({ ...prev, [skill.key]: e.target.value }))
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="register-skill-chart">
                  <RadarChart skills={skillChart} size={188} />
                </div>
              </div>
            </div>

            <div className="xp-card">
              <div className="xp-card__title">自定义键值对</div>
              <div className="register-custom">
                <label className="register-field">
                  <span>键</span>
                  <input
                    className="xp-input"
                    type="text"
                    value={customKey}
                    onChange={(e) => {
                      setCustomKey(e.target.value);
                      if (keyError) setKeyError(null);
                    }}
                    onBlur={() => void checkCustomKey(customKey)}
                  />
                </label>
                <label className="register-field">
                  <span>值</span>
                  <input
                    className="xp-input"
                    type="number"
                    step="0.001"
                    value={customValue}
                    onChange={(e) => setCustomValue(e.target.value)}
                  />
                </label>
              </div>
              {keyChecking && <div className="xp-muted">检查中…</div>}
              {keyError && <div className="xp-error">{keyError}</div>}
            </div>

            <label className="register-agree">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>
                我已阅读并同意
                <button
                  type="button"
                  className="xp-linkbtn"
                  onClick={() => openApp("guide")}
                >
                  比赛手册
                </button>
                并确认报名信息无误
              </span>
            </label>

            <div className="register-hint register-hint--center">
              提交后需等待管理员审核通过
            </div>
            <div className="dialog-buttons">
              <button type="submit" className="xp-btn xp-btn--primary" disabled={!canSubmit}>
                {busy ? "提交中…" : "确认报名"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
