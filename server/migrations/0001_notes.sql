create table notes (
  id integer primary key autoincrement,
  customer_id text not null,
  branch_id text,
  text text not null,
  member_id text not null,
  created_at integer not null
);
