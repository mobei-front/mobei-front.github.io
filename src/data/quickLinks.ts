import { Github, BookOpen, LayoutGrid, type LucideIcon } from 'lucide-react';

export interface QuickLink {
  name: string;
  icon: LucideIcon;
  url?: string;
  action?: 'portfolio';
  color: string;
}

export interface Project {
  name: string;
  icon: string;
  color: string;
  tags: string[];
  url?: string;
  pending?: boolean;
}

export const links: QuickLink[] = [
  { name: '个人博客', icon: BookOpen, url: 'https://kb.mobei-forward.xyz', color: 'from-blue-500 to-cyan-500' },
  { name: 'GitHub', icon: Github, url: 'https://github.com/mobei-isfroth', color: 'from-gray-500 to-gray-700' },
  { name: '作品集', icon: LayoutGrid, action: 'portfolio', color: 'from-purple-500 to-pink-500' },
];

// 作品集数据，按需维护
export const projects: Project[] = [
  {
    name: '数智体测管理系统',
    icon: '体',
    color: 'from-orange-500 to-rose-500',
    tags: ['校园', '体测', '数据管理'],
    url: 'https://mobei-front.github.io/campus-physique-test/',
  },
  {
    name: '聊天室',
    icon: '聊',
    color: 'from-purple-500 to-pink-500',
    tags: ['实时通信', '即时消息'],
    pending: true,
  },
  {
    name: '个人主页',
    icon: '主',
    color: 'from-blue-500 to-cyan-500',
    tags: ['React', 'TypeScript', 'Tailwind CSS'],
    url: 'https://www.mobei-forward.xyz',
  },
];
