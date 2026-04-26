FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["Velocity.Server.sln", "./"]
COPY ["src/Velocity.Domain/Velocity.Domain.csproj", "src/Velocity.Domain/"]
COPY ["src/Velocity.Application/Velocity.Application.csproj", "src/Velocity.Application/"]
COPY ["src/Velocity.Infrastructure/Velocity.Infrastructure.csproj", "src/Velocity.Infrastructure/"]
COPY ["src/Velocity.Api/Velocity.Api.csproj", "src/Velocity.Api/"]
RUN dotnet restore "./src/Velocity.Api/Velocity.Api.csproj"

COPY . .
RUN dotnet publish "./src/Velocity.Api/Velocity.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production

EXPOSE 8080

COPY --from=build /app/publish .

ENTRYPOINT ["dotnet", "Velocity.Api.dll"]
