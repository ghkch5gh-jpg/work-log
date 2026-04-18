export type Profile = {
  id: string;
  name: string;
  is_admin: boolean;
  order_index: number;
  emoji: string | null;
  created_at: string;
};

export type Project = {
  id: string;
  name: string;
  color: string;
  deadline: string | null;
  created_at: string;
};

export type TaskComment = {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

export type Task = {
  id: string;
  user_id: string;
  date: string;
  time_start: string | null;
  time_end: string | null;
  project_id: string | null;
  content: string;
  memo: string;
  done: boolean;
  carried_over: boolean;
  carried_from: string | null;
  order_index: number;
  created_at: string;
};

export type TaskInsert = Omit<Task, "id" | "created_at"> & {
  id?: string;
  created_at?: string;
};

export type TaskUpdate = Partial<Omit<Task, "id" | "user_id" | "created_at">>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & { id: string };
        Update: Partial<Profile>;
      };
      projects: {
        Row: Project;
        Insert: Partial<Project> & { name: string };
        Update: Partial<Project>;
      };
      tasks: {
        Row: Task;
        Insert: TaskInsert;
        Update: TaskUpdate;
      };
      task_comments: {
        Row: TaskComment;
        Insert: Partial<TaskComment> & {
          task_id: string;
          user_id: string;
          content: string;
        };
        Update: Partial<TaskComment>;
      };
    };
  };
};
