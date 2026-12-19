import { useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { UserAvatar } from "@/components/ui/AppBits";
import { APPS, START_PINNED, START_PROGRAMS, useLauncher } from "@/lib/app-registry";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";

function StartItem({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const def = APPS[id];
  if (!def) return null;
  return (
    <button type="button" className="startmenu__item" onClick={() => onOpen(id)}>
      <XpIcon name={def.icon} size={24} />
      <span>{def.label ?? def.title}</span>
    </button>
  );
}

function ProgramsArrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      className={`startmenu__arrow startmenu__arrow--${direction}`}
      viewBox="0 0 21 21"
      width="19"
      height="19"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10.5" cy="11" r="8.4" fill="#0d3d08" opacity=".3" />
      <circle cx="10.5" cy="10" r="8.4" fill="#3d9c2c" stroke="#1c5f12" strokeWidth="1" />
      <path
        d="M10.5 2.4a7.7 7.7 0 0 1 7.2 5.1 7.7 7.7 0 0 0-14.4 0 7.7 7.7 0 0 1 7.2-5.1z"
        fill="#93dc79"
        opacity=".85"
      />
      <path
        d={
          direction === "right"
            ? "M8.3 6.1 14.4 10.5 8.3 14.9Z"
            : "M12.7 6.1 6.6 10.5 12.7 14.9Z"
        }
        fill="#fff"
        stroke="#1b5a12"
        strokeWidth=".6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function StartMenu({ onClose }: { onClose: () => void }) {
  const { user, permissions, authLoading, logout } = useSystem();
  const { openApp } = useLauncher();
  const [allPrograms, setAllPrograms] = useState(false);

  const open = (id: string) => {
    openApp(id);
    onClose();
  };

  const avatar = user ? user.avatarUrl || site.urls.osuAvatar(user.osuId) : null;

  return (
    <div
      className="startmenu-backdrop"
      onPointerDown={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="startmenu"
        role="menu"
        aria-label="开始菜单"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="startmenu__header"
          title="打开个人中心"
          onClick={() => open("account")}
        >
          <UserAvatar src={avatar} size={48} alt={user?.username ?? "访客"} />
          <span className="startmenu__user">
            {authLoading ? "正在检查登录状态…" : user?.username ?? "Astracup 访客"}
          </span>
        </button>

        <div className="startmenu__body">
          <div className={`startmenu__left ${allPrograms ? "is-programs" : ""}`}>
            {allPrograms ? (
              <>
                <button
                  type="button"
                  className="startmenu__back"
                  onClick={() => setAllPrograms(false)}
                >
                  <ProgramsArrow direction="left" />
                  <span>返回</span>
                </button>
                {START_PROGRAMS.map((id) => (
                  <StartItem key={id} id={id} onOpen={open} />
                ))}
              </>
            ) : (
              <>
                {START_PINNED.map((id) => (
                  <StartItem key={id} id={id} onOpen={open} />
                ))}
                <div className="startmenu__spacer" aria-hidden="true" />
                <div className="startmenu__divider" />
                <button
                  type="button"
                  className="startmenu__all"
                  onClick={() => setAllPrograms(true)}
                >
                  <span>所有程序</span>
                  <ProgramsArrow direction="right" />
                </button>
              </>
            )}
          </div>

          <div className="startmenu__right">
            <button
              type="button"
              className="startmenu__rightitem"
              onClick={() => open("notepad")}
            >
              <XpIcon name="mydocs" size={24} />
              我的文档
            </button>
            <button
              type="button"
              className="startmenu__rightitem"
              onClick={() => open("mycomputer")}
            >
              <XpIcon name="computer" size={24} />
              我的电脑
            </button>
            <button
              type="button"
              className="startmenu__rightitem"
              onClick={() => open("display")}
            >
              <XpIcon name="control" size={24} />
              控制面板
            </button>
            {permissions?.isadmin && (
              <button
                type="button"
                className="startmenu__rightitem"
                onClick={() => open("admin")}
              >
                <XpIcon name="admin" size={24} />
                事务后台
              </button>
            )}
            <div className="startmenu__rightsep" />
            <button
              type="button"
              className="startmenu__rightitem"
              onClick={() => open("about")}
            >
              <XpIcon name="help" size={24} />
              帮助和支持
            </button>
            <button
              type="button"
              className="startmenu__rightitem"
              onClick={() => open("run")}
            >
              <XpIcon name="run" size={24} />
              运行...
            </button>
          </div>
        </div>

        <div className="startmenu__footer">
          <button
            type="button"
            className="startmenu__footerbtn"
            onClick={() => {
              void logout();
              onClose();
            }}
          >
            <XpIcon name="logoff" size={20} />
            注销
          </button>
          <button
            type="button"
            className="startmenu__footerbtn"
            onClick={() => open("shutdown")}
          >
            <XpIcon name="shutdown" size={20} />
            关闭计算机
          </button>
        </div>
      </div>
    </div>
  );
}
