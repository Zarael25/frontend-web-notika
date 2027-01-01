export function institutionPath(method: string, params: URLSearchParams): string | null {
  const id = params.get("id");
  const resource = params.get("resource");
  if(resource==="daily-review" || resource==="trial-review")
    return method==="GET" && params.size===1?"/institutions/reviews/"+resource.split("-")[0]:null;
  const year = params.get("year");
  const course = params.get("course");
  const objectId = /^[a-f0-9]{24}$/;
  if (id !== null && !objectId.test(id)) return null;
  let path = "/institutions" + (id ? "/" + id : "");
  const subject = params.get("subject");
  const teacher = params.get("teacher");
  const classId = params.get("classId");
  const student = params.get("student");
  if (resource === "student-classroom") {
    if (!id || !student || !objectId.test(student) || method !== "PATCH" ||
        [...params.keys()].some(key => !["id", "student", "resource"].includes(key))) return null;
    return path + "/students/" + student + "/classroom";
  }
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
  if (resource === "enrollments" || resource === "transfer" || resource === "group-transfer") {
    if (!id || !year || !/^[1-9]\d{3}$/.test(year) ||
        [...params.keys()].some(key => !["id", "year", "resource"].includes(key)) ||
        (method !== "POST" && !(method === "GET" && resource === "enrollments"))) return null;
    return path + "/years/" + year + "/enrollments" + (resource === "enrollments" ? "" : "/" + resource);
  }
  if (resource && ["notice-recipients","announcement-recipients","notice-history","announcement-history"].includes(resource)) {
    const kind=resource.startsWith("announcement-")?"announcement":"grades";
    const courseId=params.get("courseId");
    if(params.size!==new Set(params.keys()).size || method!=="GET" || !courseId || !objectId.test(courseId) || params.size!==6) return null;
    const base=new URLSearchParams(params);
    base.delete("courseId");
    base.set("resource","gradebook");
    const book=institutionPath("GET",base);
    const route=resource.endsWith("-history")?"notice-history":"notice-recipients";
    return book ? book+"/"+route+"?kind="+kind+"&courseId="+courseId : null;
  }
  if (resource === "notice-retry" || resource === "notice-preview" || resource === "notice-confirm" || resource === "daily" || resource === "verify" || resource === "sync" || resource === "decisions" || resource === "sync-preview" || resource === "headers" || resource === "codes" || resource === "sheet" || resource === "gradebook" || resource === "audit" || resource === "comparison" || resource === "activity" || resource === "exclusions" || resource === "drafts") {
    const ordinal=params.get("ordinal");
    if ((resource==="sheet"?!["GET","POST"].includes(method):method!==(resource==="daily" || resource==="sync-preview" || resource==="gradebook" || resource==="audit" || resource==="comparison"?"GET":"POST")) || !id || !year || !/^[1-9][0-9]{3}$/.test(year) || !classId || !objectId.test(classId) ||
      !ordinal || !/^[123]$/.test(ordinal) || params.size!==5) return null;
    return path + "/years/" + year + "/classes/" + classId + "/gradebook/" + ordinal + (resource==="gradebook"?"":"/"+resource);
  }
  if (resource === "classroom-submissions" || resource === "classroom-imports") {
    if (!id || !year || !/^[1-9][0-9]{3}$/.test(year) || !classId || !objectId.test(classId) ||
        (method!=="POST" && !(method==="GET" && resource==="classroom-imports")) || [...params.keys()].some(key=>!["id","year","classId","resource"].includes(key))) return null;
    return path + "/years/" + year + "/classes/" + classId + "/classroom/"+(resource==="classroom-imports"?"imports":"submissions");
  }
  if (resource === "classroom" || resource === "classroom-work" || resource === "classroom-students") {
    if (!id || !year || !/^[1-9][0-9]{3}$/.test(year) || !classId || !objectId.test(classId) ||
      !["GET", "POST"].includes(method) || [...params.keys()].some(key => !["id","year","classId","resource"].includes(key))) return null;
    return path + "/years/" + year + "/classes/" + classId + "/classroom" + (resource === "classroom-students" ? "/students" : resource === "classroom-work" ? "/work" : "");
  }
  if (resource === "roster" || resource === "registrations" || resource === "group-registration") {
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
  if (resource === "annual-limits") {
    if (!id || !year || !/^[1-9][0-9]{3}$/.test(year) || !["GET","POST"].includes(method) ||
        [...params.keys()].some(key => !["id","year","resource"].includes(key))) return null;
    return path + "/years/" + year + "/classes/annual-limits";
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
