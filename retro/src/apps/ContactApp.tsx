import { XpIcon } from "@/components/icons/XpIcon";
import { EmptyPane, ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { site } from "@/lib/site";
import type { StaffMember } from "@/lib/types";
import { useApi } from "@/lib/useApi";

interface StaffResponse {
  staff: StaffMember[];
}

export default function ContactApp() {
  const { data, loading, error, reload } = useApi<StaffResponse>("/api/staff");
  const staff = data?.staff ?? [];

  return (
    <div className="app contact-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="mail" size={16} />
          联系我们
        </span>
        <span className="app-toolbar__spacer" />
        <button type="button" className="xp-btn xp-btn--small" onClick={reload}>
          刷新
        </button>
      </div>
      <div className="app-scroll contact-body">
        <div className="contact-links">
          <a className="xp-btn" href={site.contact.qqGroup} target="_blank" rel="noreferrer">
            QQ 群 {site.contact.qqGroupNumber}
          </a>
          <a className="xp-btn" href={site.contact.bilibili} target="_blank" rel="noreferrer">
            Bilibili
          </a>
          <a className="xp-btn" href={site.contact.bilibiliLive} target="_blank" rel="noreferrer">
            直播间
          </a>
        </div>

        <div className="xp-sectionbar">
          <span className="xp-sectionbar__title">Staff</span>
          {data && <span className="app-toolbar__count">{staff.length} 人</span>}
        </div>
        {loading && !data && <LoadingPane text="正在获取成员…" />}
        {error && !loading && <ErrorPane message={error} onRetry={reload} />}
        {!loading && !error && staff.length === 0 && <EmptyPane text="暂无成员" />}
        {staff.length > 0 && (
          <div className="contact-grid">
            {staff.map((member) => {
              const name = member.name || member.osuId;
              const chips = member.category.split(/\s+/).filter(Boolean);
              return (
                <a
                  key={member.id}
                  className="contact-card"
                  href={site.urls.osuUser(member.osuId)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <div
                    className={`contact-card__cover${member.coverUrl ? "" : " contact-card__cover--empty"}`}
                    style={
                      member.coverUrl
                        ? { backgroundImage: `url("${member.coverUrl}")` }
                        : undefined
                    }
                  >
                    {chips.length > 0 && (
                      <div className="contact-card__chips">
                        {chips.map((chip) => (
                          <span key={chip}>{chip}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="contact-card__body">
                    <UserAvatar
                      src={member.avatarUrl || site.urls.osuAvatar(member.osuId)}
                      size={48}
                      alt={name}
                    />
                    <div className="contact-card__text">
                      <strong>{name}</strong>
                      {member.position && <span>{member.position}</span>}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        <div className="contact-join">
          <strong>想加入 Staff？</strong>
          <a
            className="xp-btn xp-btn--primary"
            href={site.contact.qqGroup}
            target="_blank"
            rel="noreferrer"
          >
            加入招募群
          </a>
        </div>
      </div>
    </div>
  );
}
