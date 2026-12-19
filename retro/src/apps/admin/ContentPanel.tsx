import { useState } from "react";
import MarkdownEditor from "@/components/admin/MarkdownEditor";
import { ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import { api, type ApiResult } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import type {
  NewsDetail,
  NewsInput,
  NewsItem,
  SeasonRule,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function slugFromTitle(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return base || `news-${todayLocal()}`;
}

function rulePreview(content: string): string {
  const line = content.split("\n").find((l) => l.trim()) ?? "";
  return line.replace(/^#+\s*/, "").slice(0, 80);
}

const SEASON_RE = /^[a-z0-9_-]{1,32}$/;

interface ConfirmState {
  text: string;
  confirmLabel: string;
  run: () => void | Promise<void>;
}

export default function ContentPanel() {
  const news = useApi<NewsItem[]>("/api/admin/news");
  const rules = useApi<SeasonRule[]>("/api/admin/rules");
  const [newsForm, setNewsForm] = useState<NewsInput | null>(null);
  const [newsBaseline, setNewsBaseline] = useState<string | null>(null);
  const [editingNewsId, setEditingNewsId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState<{ season: string; content: string; isNew: boolean } | null>(
    null,
  );
  const [ruleBaseline, setRuleBaseline] = useState<string | null>(null);
  const [newSeason, setNewSeason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const notify = (text: string, isError = false) => {
    setMessage(text);
    setMessageError(isError);
  };

  const clearMessage = () => {
    setMessage(null);
    setMessageError(false);
  };

  const askConfirm = (
    text: string,
    confirmLabel: string,
    run: () => void | Promise<void>,
  ) => {
    setConfirmState({ text, confirmLabel, run });
  };

  const runConfirm = async () => {
    const pending = confirmState;
    if (!pending) return;
    setConfirmState(null);
    await pending.run();
  };

  const newsDirty =
    newsForm !== null && newsBaseline !== null && JSON.stringify(newsForm) !== newsBaseline;
  const ruleDirty =
    ruleForm !== null && ruleBaseline !== null && JSON.stringify(ruleForm) !== ruleBaseline;

  const updateNews = (patch: Partial<NewsInput>) =>
    setNewsForm((form) => (form ? { ...form, ...patch } : form));

  const openNewNews = () => {
    setConfirmState(null);
    clearMessage();
    const form: NewsInput = {
      slug: "",
      title: "",
      description: "",
      date: todayLocal(),
      content: "",
      published: true,
    };
    setEditingNewsId(null);
    setRuleForm(null);
    setRuleBaseline(null);
    setNewsForm(form);
    setNewsBaseline(JSON.stringify(form));
  };

  const openEditNews = async (item: NewsItem) => {
    setConfirmState(null);
    clearMessage();
    const res = await api.get<NewsDetail>(`/api/news/${encodeURIComponent(item.slug)}`);
    if (!res.ok) {
      notify(res.error.message, true);
      return;
    }
    const d = res.data;
    const form: NewsInput = {
      slug: d.slug,
      title: d.title,
      description: d.description,
      date: d.date,
      content: d.content,
      published: d.published,
    };
    setEditingNewsId(item.id);
    setRuleForm(null);
    setRuleBaseline(null);
    setNewsForm(form);
    setNewsBaseline(JSON.stringify(form));
  };

  const closeNewsEditor = () => {
    setNewsForm(null);
    setNewsBaseline(null);
    setEditingNewsId(null);
    setConfirmState(null);
    clearMessage();
  };

  const requestCloseNews = () => {
    if (newsDirty) {
      askConfirm("有未保存的修改，确定放弃？", "放弃修改", closeNewsEditor);
      return;
    }
    closeNewsEditor();
  };

  const saveNews = async () => {
    if (!newsForm) return;
    if (!newsForm.title.trim() || !newsForm.content.trim()) {
      notify("标题和正文不能为空", true);
      return;
    }
    const isNew = editingNewsId === null;
    const payload: NewsInput = {
      ...newsForm,
      slug: newsForm.slug.trim() || slugFromTitle(newsForm.title),
      date: newsForm.date || todayLocal(),
    };
    setConfirmState(null);
    setBusy(true);
    setMessage(null);
    setMessageError(false);
    let res: ApiResult<NewsDetail>;
    if (isNew) {
      res = await api.post<NewsDetail>("/api/admin/news", payload);
      for (let n = 2; !res.ok && res.error.status === 409 && n <= 6; n += 1) {
        res = await api.post<NewsDetail>("/api/admin/news", {
          ...payload,
          slug: `${payload.slug}-${n}`,
        });
      }
    } else {
      res = await api.put<NewsDetail>(`/api/admin/news/${editingNewsId}`, payload);
    }
    setBusy(false);
    if (res.ok) {
      setNewsForm(null);
      setNewsBaseline(null);
      setEditingNewsId(null);
      notify(isNew ? "资讯已创建" : "资讯已更新");
      news.reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const deleteNews = async (item: NewsItem) => {
    setBusy(true);
    setMessage(null);
    setMessageError(false);
    const res = await api.delete(`/api/admin/news/${item.id}`);
    setBusy(false);
    if (res.ok) {
      notify("资讯已删除");
      news.reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const requestDeleteNews = (item: NewsItem) => {
    askConfirm(`删除资讯「${item.title}」？`, "删除", () => deleteNews(item));
  };

  const openNewRule = () => {
    const season = newSeason.trim().toLowerCase();
    if (!season) {
      notify("请填写赛季 ID", true);
      return;
    }
    if (!SEASON_RE.test(season)) {
      notify("赛季 ID 只能包含字母、数字、中划线或下划线（最长 32 位）", true);
      return;
    }
    if ((rules.data ?? []).some((r) => r.season === season)) {
      notify("该赛季已有规则", true);
      return;
    }
    setConfirmState(null);
    clearMessage();
    const form = { season, content: "", isNew: true };
    setNewsForm(null);
    setNewsBaseline(null);
    setEditingNewsId(null);
    setNewSeason("");
    setRuleForm(form);
    setRuleBaseline(JSON.stringify(form));
  };

  const openEditRule = (rule: SeasonRule) => {
    setConfirmState(null);
    clearMessage();
    const form = { season: rule.season, content: rule.content, isNew: false };
    setNewsForm(null);
    setNewsBaseline(null);
    setEditingNewsId(null);
    setRuleForm(form);
    setRuleBaseline(JSON.stringify(form));
  };

  const closeRuleEditor = () => {
    setRuleForm(null);
    setRuleBaseline(null);
    setConfirmState(null);
    clearMessage();
  };

  const requestCloseRule = () => {
    if (ruleDirty) {
      askConfirm("有未保存的修改，确定放弃？", "放弃修改", closeRuleEditor);
      return;
    }
    closeRuleEditor();
  };

  const saveRule = async () => {
    if (!ruleForm) return;
    const season = ruleForm.season.trim().toLowerCase();
    if (!season) {
      notify("赛季 ID 不能为空", true);
      return;
    }
    if (!SEASON_RE.test(season)) {
      notify("赛季 ID 只能包含字母、数字、中划线或下划线（最长 32 位）", true);
      return;
    }
    if (!ruleForm.content.trim()) {
      notify("规则内容不能为空", true);
      return;
    }
    setConfirmState(null);
    setBusy(true);
    setMessage(null);
    setMessageError(false);
    const res = await api.put(`/api/admin/rules/${encodeURIComponent(season)}`, {
      content: ruleForm.content,
    });
    setBusy(false);
    if (res.ok) {
      setRuleForm(null);
      setRuleBaseline(null);
      notify("规则已保存");
      rules.reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const deleteRule = async (season: string) => {
    setBusy(true);
    setMessage(null);
    setMessageError(false);
    const res = await api.delete(`/api/admin/rules/${encodeURIComponent(season)}`);
    setBusy(false);
    if (res.ok) {
      notify("规则已删除");
      rules.reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const requestDeleteRule = (season: string) => {
    askConfirm(`删除 ${season.toUpperCase()} 赛季规则？`, "删除", () => deleteRule(season));
  };

  const confirmBar = confirmState && (
    <div className="admin-confirmbar" role="alertdialog" aria-label="确认操作">
      <span>{confirmState.text}</span>
      <span className="admin-confirmbar__spacer" />
      <button
        type="button"
        className="xp-btn xp-btn--small"
        disabled={busy}
        onClick={() => setConfirmState(null)}
      >
        取消
      </button>
      <button
        type="button"
        className="xp-btn xp-btn--small xp-btn--primary"
        disabled={busy}
        onClick={() => void runConfirm()}
      >
        {confirmState.confirmLabel}
      </button>
    </div>
  );

  const messageBanner = message && (
    <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
      {message}
    </div>
  );

  if (newsForm) {
    return (
      <div className="admin-panel">
        <div className="admin-subbar">
          <button type="button" className="xp-btn xp-btn--small" onClick={requestCloseNews}>
            « 返回
          </button>
          <strong>{editingNewsId === null ? "新建资讯" : "编辑资讯"}</strong>
          {newsDirty && (
            <span className="admin-unsaved" title="有未保存的修改">
              未保存
            </span>
          )}
          <span className="admin-subbar__spacer" />
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            disabled={busy}
            onClick={() => void saveNews()}
          >
            {busy ? "保存中…" : "保存"}
          </button>
        </div>
        {messageBanner}
        {confirmBar}
        <div className="admin-form">
          <label className="admin-field">
            <span>标题 *</span>
            <input
              className="xp-input"
              value={newsForm.title}
              onChange={(e) => updateNews({ title: e.target.value })}
            />
          </label>
          <label className="admin-field">
            <span>日期</span>
            <input
              className="xp-input"
              type="date"
              value={newsForm.date}
              onChange={(e) => updateNews({ date: e.target.value })}
            />
          </label>
          <label className="admin-field admin-field--wide">
            <span>摘要</span>
            <input
              className="xp-input"
              value={newsForm.description}
              onChange={(e) => updateNews({ description: e.target.value })}
            />
          </label>
          <div className="admin-field admin-field--wide">
            <span>正文（Markdown）*</span>
            <MarkdownEditor
              value={newsForm.content}
              onChange={(value) => updateNews({ content: value })}
              placeholder={"# 标题\n\n正文内容……"}
            />
          </div>
          <label className="admin-check">
            <input
              type="checkbox"
              checked={newsForm.published}
              onChange={(e) => updateNews({ published: e.target.checked })}
            />
            发布（取消勾选为草稿）
          </label>
        </div>
      </div>
    );
  }

  if (ruleForm) {
    const currentRule = (rules.data ?? []).find(
      (item) => item.season.toLowerCase() === ruleForm.season.toLowerCase(),
    );
    return (
      <div className="admin-panel">
        <div className="admin-subbar">
          <button type="button" className="xp-btn xp-btn--small" onClick={requestCloseRule}>
            « 返回
          </button>
          <strong>{ruleForm.isNew ? "新建规则" : "编辑规则"}</strong>
          {ruleDirty && (
            <span className="admin-unsaved" title="有未保存的修改">
              未保存
            </span>
          )}
          <span className="admin-subbar__spacer" />
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            disabled={busy}
            onClick={() => void saveRule()}
          >
            {busy ? "保存中…" : "保存"}
          </button>
        </div>
        {messageBanner}
        {confirmBar}
        <div className="admin-rule-info">
          {currentRule?.updatedAt
            ? `上次更新：${fmtDateTime(currentRule.updatedAt)}`
            : "尚未保存到数据库"}
        </div>
        <div className="admin-form">
          <label className="admin-field">
            <span>赛季 ID{ruleForm.isNew ? " *" : ""}</span>
            <input
              className="xp-input"
              value={ruleForm.season}
              disabled={!ruleForm.isNew}
              onChange={(e) =>
                setRuleForm({ ...ruleForm, season: e.target.value.toLowerCase() })
              }
            />
          </label>
          <div className="admin-field admin-field--wide">
            <span>内容（Markdown）*</span>
            <MarkdownEditor
              value={ruleForm.content}
              onChange={(value) => setRuleForm({ ...ruleForm, content: value })}
              placeholder={"# 赛季规则……"}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      {messageBanner}
      {confirmBar}

      <div className="admin-sectionbar">
        资讯
        <button type="button" className="xp-btn xp-btn--small" onClick={openNewNews}>
          新建资讯
        </button>
      </div>
      {news.loading && !news.data && <LoadingPane text="正在获取资讯…" />}
      {news.error && !news.loading && <ErrorPane message={news.error} onRetry={news.reload} />}
      {!news.error && (
        <div className="admin-table-wrap">
          <table className="xp-table admin-table">
            <thead>
              <tr>
                <th>标题</th>
                <th>slug</th>
                <th>日期</th>
                <th>更新时间</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {(news.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="admin-empty">
                    暂无资讯
                  </td>
                </tr>
              )}
              {(news.data ?? []).map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="admin-news-title">{item.title}</div>
                    {item.description && (
                      <div className="admin-news-desc">{item.description}</div>
                    )}
                  </td>
                  <td className="admin-slug" title={item.slug}>
                    {item.slug}
                  </td>
                  <td className="xp-nowrap">{item.date}</td>
                  <td className="xp-nowrap">{fmtDateTime(item.updatedAt)}</td>
                  <td>
                    <span
                      className={`admin-pill ${item.published ? "admin-pill--on" : ""}`}
                    >
                      {item.published ? "已发布" : "草稿"}
                    </span>
                  </td>
                  <td className="admin-row-actions">
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy}
                      onClick={() => void openEditNews(item)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy}
                      onClick={() => requestDeleteNews(item)}
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="admin-sectionbar">
        赛季规则
        <span className="admin-inline">
          <input
            className="xp-input"
            placeholder="赛季 ID"
            value={newSeason}
            onChange={(e) => setNewSeason(e.target.value)}
          />
          <button type="button" className="xp-btn xp-btn--small" onClick={openNewRule}>
            新建规则
          </button>
        </span>
      </div>
      {rules.loading && !rules.data && <LoadingPane text="正在获取规则…" />}
      {rules.error && !rules.loading && (
        <ErrorPane message={rules.error} onRetry={rules.reload} />
      )}
      {!rules.error && (
        <div className="admin-table-wrap">
          <table className="xp-table admin-table">
            <thead>
              <tr>
                <th>赛季</th>
                <th>内容</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {(rules.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    暂无规则
                  </td>
                </tr>
              )}
              {(rules.data ?? []).map((rule) => (
                <tr
                  key={rule.season}
                  className="admin-rule-row"
                  title="点击编辑"
                  onClick={() => openEditRule(rule)}
                >
                  <td>{rule.season.toUpperCase()}</td>
                  <td>{rulePreview(rule.content)}</td>
                  <td className="xp-nowrap">{fmtDateTime(rule.updatedAt)}</td>
                  <td
                    className="admin-row-actions"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy}
                      onClick={() => openEditRule(rule)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy}
                      onClick={() => requestDeleteRule(rule.season)}
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
