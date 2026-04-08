import RoomForm from "../room-form";

export default function NewRoomPage() {
  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-bold text-foreground">Add New Room</h2>
      <RoomForm />
    </div>
  );
}
