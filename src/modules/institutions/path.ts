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
  if (resource === "subjects") {
    if (!id || year !== null || course !== null || teacher !== null || (subject !== null && !objectId.test(subject)) ||
        (method === "POST" && subject) || (["PUT", "PATCH"].includes(method) && !subject)) return null;
    return path + "/subjects" + (subject ? "/" + subject : "") + (method === "PATCH" ? "/status" : "");
  }
  if (subject !== null) return null;
  if (resource === "teachers") {
    if (!id || year !== null || course !== null || (teacher !== null && !objectId.test(teacher)) ||
        (method === "POST" && teacher) || (["PUT", "PATCH"].includes(method) && !teacher)) return null;
    return path + "/teachers" + (teacher ? "/" + teacher : "") + (method === "PATCH" ? "/status" : "");
  }
  if (teacher !== null) return null;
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
