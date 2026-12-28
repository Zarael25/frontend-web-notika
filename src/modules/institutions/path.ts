export function institutionPath(method: string, params: URLSearchParams) {
  const id = params.get("id");
  const resource = params.get("resource");
  const year = params.get("year");
  const course = params.get("course");
  const objectId = /^[a-f0-9]{24}$/;
  if (id !== null && !objectId.test(id)) return null;
  let path = "/institutions" + (id ? "/" + id : "");
  const subject = params.get("subject");
  const teacher = params.get("teacher");
  const classId = params.get("classId");
  const student = params.get("student");
  if (resource === "student-profile" || resource === "student-check") {
    if (!id || [...params.keys()].some(key => !["id", "student", "resource"].includes(key))) return null;
    const base = path + "/students";
    if (resource === "student-check") return method === "POST" && student === null ? base + "/check" : null;
    if (student === null) return method === "POST" ? base : null;
    return objectId.test(student) && ["GET", "PATCH"].includes(method) ? base + "/" + student : null;
  }
  if (resource === "students") {
    if (!id || [...params.keys()].some(key => !["id", "student", "resource"].includes(key))) return null;
    if (method === "GET" && student === null) return path + "/students";
    if (!student || !objectId.test(student) || !["PATCH", "PUT"].includes(method)) return null;
    return path + "/students/" + student + (method === "PATCH" ? "/status" : "/password");
  }
  if (student !== null) return null;
  if (resource === "enrollment-preview" || resource === "enrollment-confirm") {
    if (method !== "POST" || !id || !year || !/^[1-9]\d{3}$/.test(year) ||
        [...params.keys()].some(key => !["id", "year", "resource"].includes(key))) return null;
    return path + "/years/" + year + "/enrollments/" + (resource === "enrollment-preview" ? "preview" : "confirm");
  }
  if (resource === "enrollments" || resource === "transfer") {
    if (!id || !year || !/^[1-9]\d{3}$/.test(year) ||
        [...params.keys()].some(key => !["id", "year", "resource"].includes(key)) ||
        (method !== "POST" && !(method === "GET" && resource === "enrollments"))) return null;
    return path + "/years/" + year + "/enrollments" + (resource === "transfer" ? "/transfer" : "");
  }
  if (resource === "roster" || resource === "registrations") {
    if (method !== (resource === "roster" ? "GET" : "POST") || !id || !year || !/^[1-9][0-9]{3}$/.test(year) ||
        !course || !objectId.test(course) || !classId || !objectId.test(classId) ||
        [...params.keys()].some(key => !["id", "year", "resource", "classId", "course"].includes(key))) return null;
    return path + "/years/" + year + "/classes/" + classId + "/courses/" + course + "/" + resource;
  }
  if (classId !== null) return null;
  if (resource === "subjects") {
    if (!id || year !== null || course !== null || teacher !== null || (subject !== null && !objectId.test(subject)) ||
        (method === "POST" && subject) || (["PUT", "PATCH"].includes(method) && !subject)) return null;
    return path + "/subjects" + (subject ? "/" + subject : "") + (method === "PATCH" ? "/status" : "");
  }
  if (resource === "subject-classes") {
    if (method !== "GET" || !id || !year || !/^[1-9][0-9]{3}$/.test(year) ||
        !subject || !objectId.test(subject) || teacher !== null || course !== null) return null;
    return path + "/years/" + year + "/classes/by-subject/" + subject;
  }
  if (subject !== null) return null;
  if (resource === "teachers") {
    if (!id || year !== null || course !== null || (teacher !== null && !objectId.test(teacher)) ||
        (method === "POST" && teacher) || (["PUT", "PATCH"].includes(method) && !teacher)) return null;
    return path + "/teachers" + (teacher ? "/" + teacher : "") + (method === "PATCH" ? "/status" : "");
  }
  if (resource === "teacher-classes") {
    if (method !== "GET" || !id || !year || !/^[1-9][0-9]{3}$/.test(year) ||
        !teacher || !objectId.test(teacher) || course !== null) return null;
    return path + "/years/" + year + "/classes/by-teacher/" + teacher;
  }
  if (teacher !== null) return null;
  if (resource === "exclusive-blocks") {
    if (!id || year !== null || course !== null || !["GET", "PUT"].includes(method)) return null;
    return path + "/exclusive-blocks";
  }
  if (resource === "classes") {
    if (!id || !year || !/^[1-9][0-9]{3}$/.test(year) || course !== null ||
        !["GET", "POST"].includes(method)) return null;
    return path + "/years/" + year + "/classes";
  }
  if (resource === "course-classes") {
    if (method !== "GET" || !id || !year || !/^[1-9][0-9]{3}$/.test(year) ||
        !course || !objectId.test(course)) return null;
    return path + "/years/" + year + "/classes/by-course/" + course;
  }
  if (resource === "courses") {
    if (!id || !year || !/^[1-9]\d{3}$/.test(year) ||
        (course !== null && !objectId.test(course)) ||
        (method === "POST" && course) || (["PUT", "PATCH"].includes(method) && !course)) return null;
    path += "/years/" + year + "/courses" + (course ? "/" + course : "") + (method === "PATCH" ? "/status" : "");
  } else {
    if (year !== null || course !== null || method === "PATCH" || (method === "PUT" && !id)) return null;
    if (resource !== null) {
      if (!id || (method === "PUT" ? resource !== "current-period" : resource !== "years")) return null;
      path += "/" + resource;
    }
  }
  return path;
}
