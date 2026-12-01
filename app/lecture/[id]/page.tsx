import LectureEditor from "../../lecture-editor";

export default async function LecturePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LectureEditor key={id} id={id} />;
}
