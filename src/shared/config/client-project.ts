export type ClientAccount = { id: string; name: string; createdAt: string };
export type ProjectStage = {
  id: string;
  title: string;
  state: 'pending' | 'active' | 'done';
  note: string;
};
export type ClientProject = {
  id: string;
  clientId: string;
  title: string;
  location: string;
  summary: string;
  stages: ProjectStage[];
  updatedAt: string;
  revision: string;
};
