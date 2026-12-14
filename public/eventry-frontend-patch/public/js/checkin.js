
const form = document.querySelector("#checkin-form");
const result = document.querySelector("#result");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const token = document.querySelector("#ticket-token").value.trim();
    const eventId = document.querySelector("#event-id").value.trim();

    result.textContent = "Checking ticket...";

    try {
        const response = await fetch("/api/checkin", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${localStorage.getItem("eventryToken")}`,
            },
            body: JSON.stringify({ token, eventId }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Check-in failed");
        }

        result.textContent = "Ticket successfully checked in!";
        form.reset();

    } catch (error) {
        result.textContent = error.message;
    }
});
