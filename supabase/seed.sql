insert into institutions(name) values('Westbridge University'),('North College');
insert into units(org,name,kind) values(1,'Computer Science','Department'),(2,'Section B','Section');
insert into units(org,name,kind,parent) values(1,'BSc Computing','Course',1),(1,'2026–27','Year',3),(1,'Semester 3','Semester',4),(1,'CS • Section A','Section',5);
insert into members(account,org,name,role) select id,case when email='user5@example.test' then 2 else 1 end,(array['Avery Chen','Maya Rao','Alex Reed','Noah Park','Jess Bell'])[substring(email,5,1)::int],case email when 'user2@example.test' then 'teacher' when 'user3@example.test' then 'admin' else 'student' end from auth.users where email ~ '^user[1-5]@example\.test$' order by email;
insert into subjects(section,name) values(6,'Data Structures'),(6,'Linear Algebra'),(6,'Computer Networks'),(6,'Design Systems'),(2,'Physics');
insert into roster(subject,member) select a,b from generate_series(1,4)a,generate_series(1,4)b where b<>3;
insert into roster(subject,member) values(5,5);
