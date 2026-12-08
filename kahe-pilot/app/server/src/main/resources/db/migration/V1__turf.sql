CREATE TABLE turf_write_lock (id integer PRIMARY KEY);
INSERT INTO turf_write_lock (id) VALUES (1);

CREATE TABLE turf_record (
    kind varchar(32) NOT NULL,
    id varchar(200) NOT NULL,
    body text NOT NULL,
    PRIMARY KEY (kind, id)
);

CREATE TABLE active_booking (
    booking_id varchar(80) PRIMARY KEY,
    student_id varchar(200) NOT NULL,
    civil_date date NOT NULL,
    turf_id varchar(200) NOT NULL,
    slot_id varchar(200) NOT NULL,
    CONSTRAINT one_student_booking UNIQUE (student_id, civil_date),
    CONSTRAINT one_slot_booking UNIQUE (turf_id, civil_date, slot_id)
);

CREATE SEQUENCE booking_number START WITH 1;
